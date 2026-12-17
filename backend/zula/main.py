"""ZULA Core API (FastAPI). Binds to 127.0.0.1 only."""
from __future__ import annotations

import asyncio
import logging
import os
import re
from pathlib import Path
import shutil
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler
from typing import Literal

import secrets
from urllib.parse import urlparse

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select

from . import __version__, comfy, config, db, hardware, runner
from .templates import TEMPLATES, resolve_params

log = logging.getLogger("zula")


def _setup_logging() -> None:
    if log.handlers:
        return
    h = RotatingFileHandler(config.zula_home() / "logs" / "zula.log", maxBytes=2_000_000, backupCount=5, encoding="utf-8")
    h.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    log.addHandler(h)
    log.setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    _setup_logging()
    db.init()
    config.token()  # make sure the token file exists before clients look for it
    hardware.snapshot()  # prime psutil cpu_percent
    log.info("ZULA core %s started, home=%s", __version__, config.zula_home())
    task = asyncio.create_task(runner.loop())
    if db.get_settings().get("comfy_autostart") and not os.environ.get("ZULA_DISABLE_AUTOSTART"):
        try:
            log.info("ComfyUI autostart: %s", await comfy.start())
        except Exception as e:  # noqa: BLE001 – a missing ComfyUI must not stop the core
            log.warning("ComfyUI autostart failed: %s", e)
    yield
    task.cancel()
    log.info("ZULA core stopped")


app = FastAPI(title="ZULA Core", version=__version__, lifespan=lifespan)


@app.middleware("http")
async def require_token(request: Request, call_next):
    # Every /api call needs the local token. CORS preflights are answered by the CORS middleware (outer layer).
    if request.url.path.startswith("/api"):
        sent = request.headers.get("x-zula-token", "")
        if not secrets.compare_digest(sent, config.token()):
            return JSONResponse({"detail": "missing or invalid ZULA token"}, status_code=401)
    return await call_next(request)


# Starlette runs the last-added middleware first: TrustedHost → CORS → token check.
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-Zula-Token"],
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])

ProjectType = Literal["film", "presentation", "podcast", "radio", "restoration", "music", "other"]


class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    type: ProjectType = "film"
    description: str = Field(default="", max_length=5000)


class ProjectPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    type: ProjectType | None = None
    description: str | None = Field(default=None, max_length=5000)
    archived: bool | None = None


class SettingsPatch(BaseModel):
    language: Literal["he", "en"] | None = None
    comfy_url: str | None = Field(default=None, pattern=r"^https?://[^\s]+$")
    comfy_path: str | None = None
    comfy_autostart: bool | None = None

    @field_validator("comfy_path")
    @classmethod
    def _portable_only(cls, v: str | None) -> str | None:
        # ZULA runs <path>\python_embeded\python.exe, so only accept a real ComfyUI Portable folder.
        if v is not None:
            try:
                comfy.install_paths(v)
            except FileNotFoundError as e:
                raise ValueError(str(e)) from None
        return v

    @field_validator("comfy_url")
    @classmethod
    def _loopback_only(cls, v: str | None) -> str | None:
        # The core fetches this URL server-side, so it must not point at arbitrary hosts (SSRF).
        # A remote ComfyUI will be supported later through an explicit, confirmed remote-engine setting.
        if v is not None and urlparse(v).hostname not in config.LOOPBACK_HOSTS:
            raise ValueError("ComfyUI URL must be on this computer (127.0.0.1 / localhost)")
        return v


def _iso(dt: datetime) -> str:
    # SQLite drops tzinfo; values are always written in UTC, so re-attach it before sending to clients.
    return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).isoformat()


def _project_dict(p: db.Project, asset_count: int = 0) -> dict:
    return {"id": p.id, "name": p.name, "type": p.type, "description": p.description, "archived": p.archived,
            "created_at": _iso(p.created_at), "updated_at": _iso(p.updated_at), "asset_count": asset_count}


@app.get("/api/health")
def health():
    return {"ok": True, "version": __version__, "home": str(config.zula_home())}


@app.get("/api/system")
def system():
    return hardware.snapshot()


@app.get("/api/settings")
def get_settings():
    return db.get_settings()


@app.patch("/api/settings")
def patch_settings(body: SettingsPatch):
    vals = body.model_dump(exclude_none=True)
    log.info("settings changed: %s", list(vals))
    return db.set_settings(vals)


@app.get("/api/projects")
def list_projects(include_archived: bool = False):
    with db.session() as s:
        q = select(db.Project).order_by(db.Project.updated_at.desc())
        if not include_archived:
            q = q.where(db.Project.archived.is_(False))
        projects = list(s.scalars(q))
        counts = {pid: n for pid, n in s.execute(
            select(db.Asset.project_id, func.count()).group_by(db.Asset.project_id))} if projects else {}
        return [_project_dict(p, counts.get(p.id, 0)) for p in projects]


@app.post("/api/projects", status_code=201)
def create_project(body: ProjectIn):
    with db.session() as s:
        p = db.Project(name=body.name.strip(), type=body.type, description=body.description)
        s.add(p)
        s.commit()
        (config.zula_home() / "projects" / p.id).mkdir(parents=True, exist_ok=True)
        log.info("project created %s %r", p.id, p.name)
        return _project_dict(p)


def _get_project(s, pid: str) -> db.Project:
    p = s.get(db.Project, pid)
    if not p:
        raise HTTPException(404, "project not found")
    return p


@app.get("/api/projects/{pid}")
def get_project(pid: str):
    with db.session() as s:
        return _project_dict(_get_project(s, pid))


@app.patch("/api/projects/{pid}")
def patch_project(pid: str, body: ProjectPatch):
    with db.session() as s:
        p = _get_project(s, pid)
        for k, v in body.model_dump(exclude_none=True).items():
            setattr(p, k, v.strip() if isinstance(v, str) and k == "name" else v)
        s.commit()
        return _project_dict(p)


@app.delete("/api/projects/{pid}")
def delete_project(pid: str):
    """Removes the project record only. Media files on disk are never deleted here; assets become unassigned."""
    with db.session() as s:
        p = _get_project(s, pid)
        s.delete(p)
        s.commit()
        log.info("project deleted %s (files kept)", pid)
        return {"deleted": pid, "files_kept": True}


# ---------- jobs (carried over from the ChatGPT prototype's /api/jobs, on the shared jobs table) ----------

JobCategory = Literal["video", "image", "audio", "automation", "other"]


class JobIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    category: JobCategory = "other"
    details: str = Field(default="", max_length=4000)
    project_id: str | None = None


def _job_dict(j: db.Job) -> dict:
    return {"id": j.id, "title": j.params.get("title", ""), "category": j.kind, "status": j.status,
            "progress": j.progress, "engine": j.engine, "project_id": j.project_id,
            "details": j.params.get("details", ""), "error": j.error,
            "template": j.params.get("template"), "params": j.params.get("resolved"),
            "assets": (j.result or {}).get("assets", []),
            "created_at": _iso(j.created_at), "finished_at": _iso(j.finished_at) if j.finished_at else None}


@app.get("/api/jobs")
def list_jobs(project_id: str | None = None, limit: int = 100):
    with db.session() as s:
        q = select(db.Job).order_by(db.Job.created_at.desc()).limit(max(1, min(limit, 500)))
        if project_id:
            q = q.where(db.Job.project_id == project_id)
        return [_job_dict(j) for j in s.scalars(q)]


@app.post("/api/jobs", status_code=201)
def create_job(body: JobIn):
    """Records a job in the queue. No engine runs it yet – workers arrive with the ComfyUI bridge (phase 4)."""
    title = body.title.strip()
    if not title:
        raise HTTPException(422, "Job title cannot be empty")
    with db.session() as s:
        if body.project_id:
            _get_project(s, body.project_id)
        j = db.Job(kind=body.category, engine="manual", project_id=body.project_id,
                   params={"title": title, "details": body.details})
        s.add(j)
        s.commit()
        log.info("job queued %s %r", j.id, title)
        return _job_dict(j)


@app.post("/api/jobs/{jid}/cancel")
async def cancel_job(jid: str):
    with db.session() as s:
        j = s.get(db.Job, jid)
        if not j:
            raise HTTPException(404, "job not found")
        if j.status not in ("queued", "running"):
            raise HTTPException(409, f"job is already {j.status}")
        was_running = j.status == "running"
        j.status = "cancelled"
        j.finished_at = datetime.now(timezone.utc)
        s.commit()
        out = _job_dict(j)
    if was_running and j.engine == "comfy":
        try:
            await comfy.interrupt(runner.current_prompt(jid))
        except httpx.HTTPError:
            log.warning("could not reach ComfyUI to interrupt job %s", jid)
    return out


# ---------- generation through ComfyUI (phase 4) ----------

class GenerateIn(BaseModel):
    template: str
    project_id: str | None = None
    input_asset_id: str | None = None
    params: dict = Field(default_factory=dict)


async def _missing_models(templates) -> dict[str, list[dict]] | None:
    """Per template: model files ComfyUI does not list. None when ComfyUI is offline (unknown)."""
    folders = {f for t in templates for f, _ in t.models}
    try:
        have = await comfy.available(folders)
    except httpx.HTTPError:
        return None
    return {t.id: [{"folder": f, "name": n} for f, n in t.models if n not in have.get(f, set())] for t in templates}


@app.get("/api/comfy/templates")
async def comfy_templates():
    missing = await _missing_models(TEMPLATES.values())
    return [{**t.public(), "missing": None if missing is None else missing[t.id],
             "ready": None if missing is None else not missing[t.id]} for t in TEMPLATES.values()]


@app.post("/api/generate", status_code=201)
async def generate(body: GenerateIn):
    t = TEMPLATES.get(body.template)
    if not t:
        raise HTTPException(404, "unknown template")
    try:
        p = resolve_params(t, body.params)
    except (ValueError, TypeError) as e:
        raise HTTPException(422, str(e))
    missing = await _missing_models([t])
    if missing and missing[t.id]:
        raise HTTPException(409, {"message": "models missing in ComfyUI", "missing": missing[t.id]})
    input_path = None
    with db.session() as s:
        if body.project_id:
            _get_project(s, body.project_id)
        if t.input_image:
            a = s.get(db.Asset, body.input_asset_id or "")
            if not a or a.kind != "image":
                raise HTTPException(422, "this template needs an image (input_asset_id)")
            input_path = a.path
        title = f"{t.title_he} · {p['prompt'][:60]}"
        j = db.Job(kind=t.kind, engine="comfy", project_id=body.project_id,
                   params={"title": title, "template": t.id, "resolved": p, "input_path": input_path,
                           "input_asset_id": body.input_asset_id})
        s.add(j)
        s.commit()
        out = _job_dict(j)
    log.info("generation queued %s %s", out["id"], t.id)
    runner.wake()
    return out


@app.post("/api/comfy/start")
async def comfy_start():
    try:
        return await comfy.start()
    except FileNotFoundError as e:
        raise HTTPException(409, str(e))


@app.post("/api/comfy/stop")
def comfy_stop():
    return comfy.stop()


# ---------- assets (first slice of the vault: import + generated files) ----------

ALLOWED_MEDIA = {".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image", ".bmp": "image",
                 ".mp4": "video", ".webm": "video", ".mov": "video", ".mkv": "video", ".gif": "video",
                 ".mp3": "audio", ".wav": "audio", ".flac": "audio", ".ogg": "audio", ".m4a": "audio"}


def _asset_dict(a: db.Asset) -> dict:
    return {"id": a.id, "project_id": a.project_id, "kind": a.kind, "source": a.source, "name": Path(a.path).name,
            "bytes": (a.meta or {}).get("bytes"), "template": (a.meta or {}).get("template"),
            "params": (a.meta or {}).get("params"), "job_id": (a.meta or {}).get("job_id"),
            "favorite": a.favorite, "created_at": _iso(a.created_at)}


@app.get("/api/assets")
def list_assets(project_id: str | None = None, source: str | None = None, limit: int = 200):
    with db.session() as s:
        q = select(db.Asset).order_by(db.Asset.created_at.desc()).limit(max(1, min(limit, 1000)))
        if project_id:
            q = q.where(db.Asset.project_id == project_id)
        if source:
            q = q.where(db.Asset.source == source)
        return [_asset_dict(a) for a in s.scalars(q)]


@app.post("/api/assets/upload", status_code=201)
async def upload_asset(file: UploadFile = File(...), project_id: str | None = Form(None)):
    """Copies an imported file into the project folder. The user's original is only read, never moved or changed."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_MEDIA:
        raise HTTPException(415, f"unsupported file type {ext or '(none)'}")
    with db.session() as s:
        if project_id:
            _get_project(s, project_id)
    stem = re.sub(r"[^\w\-. ]", "_", Path(file.filename).stem)[:80] or "file"
    dest_dir = runner.project_dir(project_id) / "imports"
    dest_dir.mkdir(exist_ok=True)
    dest = runner._unique(dest_dir / f"{stem}{ext}")
    size = 0
    with dest.open("wb") as out:
        while chunk := await file.read(8 << 20):
            size += len(chunk)
            out.write(chunk)
    with db.session() as s:
        a = db.Asset(project_id=project_id, kind=ALLOWED_MEDIA[ext], path=str(dest), source="import",
                     meta={"bytes": size, "original_name": file.filename})
        s.add(a)
        s.commit()
        log.info("asset imported %s %s", a.id, dest.name)
        return _asset_dict(a)


@app.get("/api/assets/{aid}/file")
def asset_file(aid: str):
    with db.session() as s:
        a = s.get(db.Asset, aid)
        if not a:
            raise HTTPException(404, "asset not found")
        p = Path(a.path)
    if not p.is_file():
        raise HTTPException(410, "file is no longer on disk")
    return FileResponse(p)


@app.get("/api/comfy/status")
async def comfy_status():
    return await comfy.status()


@app.get("/api/comfy/models")
async def comfy_models():
    try:
        return await comfy.models()
    except httpx.HTTPError as e:
        raise HTTPException(503, f"ComfyUI unreachable: {type(e).__name__}")


@app.get("/api/tools")
def tools():
    def which(name):
        return shutil.which(name)
    return {"ffmpeg": which("ffmpeg"), "ffprobe": which("ffprobe"), "nvidia_smi": which("nvidia-smi")}


@app.post("/api/backup")
def backup():
    import sqlite3
    dest = config.zula_home() / "backups" / f"zula_{datetime.now():%Y%m%d_%H%M%S}.db"
    src = sqlite3.connect(config.db_path())
    dst = sqlite3.connect(dest)
    with dst:
        src.backup(dst)
    src.close(); dst.close()
    log.info("backup written %s", dest)
    return {"path": str(dest), "bytes": dest.stat().st_size}


@app.websocket("/ws")
async def ws(socket: WebSocket):
    """Pushes a live system snapshot every 2 seconds while the client is connected.
    Browsers cannot set headers on WebSockets, so the token comes as ?token=; Origin is checked too."""
    origin = socket.headers.get("origin")
    if (origin and origin not in config.ALLOWED_ORIGINS) or not secrets.compare_digest(
            socket.query_params.get("token", ""), config.token()):
        await socket.close(code=1008)
        return
    await socket.accept()
    try:
        while True:
            snap = await asyncio.to_thread(hardware.snapshot)
            await socket.send_json({"type": "system", "data": snap})
            await asyncio.sleep(2)
    except (WebSocketDisconnect, RuntimeError):
        pass
