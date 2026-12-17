"""ComfyUI job runner (phase 4).

One background task takes queued `engine="comfy"` jobs in order, submits the template workflow to ComfyUI's
/prompt, follows progress over ComfyUI's WebSocket, then copies the outputs into the ZULA project folder and
registers them as assets. Source files are never overwritten (unique names). Cancelling a running job sends
/interrupt to ComfyUI.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

import httpx
import websockets
from sqlalchemy import select

from . import comfy, config, db
from .templates import TEMPLATES

log = logging.getLogger("zula.runner")
_wake = asyncio.Event()
_current: dict = {}  # job id / prompt id of the running job


class Interrupted(Exception):
    """ComfyUI reported the prompt as interrupted (user cancelled)."""


def wake() -> None:
    _wake.set()


def current_prompt(job_id: str) -> str | None:
    return _current.get("prompt_id") if _current.get("job_id") == job_id else None


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _update(job_id: str, **vals) -> None:
    with db.session() as s:
        j = s.get(db.Job, job_id)
        if j:
            for k, v in vals.items():
                setattr(j, k, v)
            s.commit()


def _status(job_id: str) -> str | None:
    with db.session() as s:
        j = s.get(db.Job, job_id)
        return j.status if j else None


def _unique(path: Path) -> Path:
    if not path.exists():
        return path
    for i in range(1, 10_000):
        p = path.with_name(f"{path.stem}_{i}{path.suffix}")
        if not p.exists():
            return p
    raise RuntimeError("no free file name")


OUTPUT_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm", ".mov", ".mkv", ".wav", ".mp3", ".flac"}


def safe_output_path(dest_dir: Path, job_id: str, filename: str) -> Path:
    """File names come from ComfyUI (any custom node), so treat them as untrusted: base name only,
    known media extension, and the final path must stay inside dest_dir."""
    name = re.sub(r"[^\w\-. ]", "_", filename.replace("\\", "/").rsplit("/", 1)[-1]).strip(". ")
    ext = Path(name).suffix.lower()
    if not name or ext not in OUTPUT_EXT:
        raise ValueError(f"unexpected output file from ComfyUI: {filename!r}")
    dest = _unique(dest_dir / f"{job_id}_{name}")
    if not dest.resolve().is_relative_to(dest_dir.resolve()):
        raise ValueError(f"output path escapes the project folder: {filename!r}")
    return dest


def project_dir(project_id: str | None) -> Path:
    d = config.zula_home() / "projects" / (project_id or "_inbox")
    d.mkdir(parents=True, exist_ok=True)
    return d


async def _upload_input(c: httpx.AsyncClient, url: str, asset_path: str) -> str:
    p = Path(asset_path)
    with p.open("rb") as fh:
        r = await c.post(f"{url}/upload/image", files={"image": (f"zula_{uuid.uuid4().hex[:8]}{p.suffix}", fh)},
                         data={"type": "input", "overwrite": "false"})
    r.raise_for_status()
    j = r.json()
    return f"{j['subfolder']}/{j['name']}" if j.get("subfolder") else j["name"]


async def _run(job: db.Job) -> None:
    t = TEMPLATES[job.params["template"]]
    params = dict(job.params["resolved"])
    url = comfy.base_url()
    client_id = uuid.uuid4().hex
    ws_url = url.replace("http", "ws", 1) + f"/ws?clientId={client_id}"
    async with httpx.AsyncClient(timeout=60) as c:
        if t.input_image:
            params["image"] = await _upload_input(c, url, job.params["input_path"])
        workflow = t.build(params)
        async with websockets.connect(ws_url, max_size=None, open_timeout=10) as ws:
            r = await c.post(f"{url}/prompt", json={"prompt": workflow, "client_id": client_id})
            if r.status_code != 200:
                raise RuntimeError(f"ComfyUI rejected the workflow: {r.text[:1500]}")
            pid = r.json()["prompt_id"]
            _current.update(job_id=job.id, prompt_id=pid)
            _update(job.id, status="running", result={"prompt_id": pid}, progress=0.01)
            log.info("job %s → prompt %s", job.id, pid)
            done_samplers: set[str] = set()
            n = max(1, len(t.samplers))
            while True:
                try:
                    raw = await asyncio.wait_for(ws.recv(), timeout=30)
                except asyncio.TimeoutError:
                    # quiet socket (long VAE decode / model load) – check history in case we missed the end
                    if (await c.get(f"{url}/history/{pid}")).json().get(pid):
                        break
                    if _status(job.id) == "cancelled":
                        return
                    continue
                if isinstance(raw, bytes):
                    continue  # preview frames
                msg = json.loads(raw)
                d = msg.get("data", {})
                if d.get("prompt_id") not in (None, pid):
                    continue
                typ = msg.get("type")
                if typ == "progress" and d.get("node") in t.samplers:
                    frac = d["value"] / max(1, d["max"])
                    if frac >= 1:
                        done_samplers.add(d["node"])
                    _update(job.id, progress=round(min(0.97, 0.02 + 0.93 * (len(done_samplers) + (0 if frac >= 1 else frac)) / n), 4))
                elif typ == "executing" and d.get("node") is None and d.get("prompt_id") == pid:
                    break
                elif typ == "execution_error":
                    raise RuntimeError(f"{d.get('node_type')}: {d.get('exception_message', '')[:1500]}")
                elif typ == "execution_interrupted":
                    raise Interrupted()
        hist = (await c.get(f"{url}/history/{pid}")).json().get(pid, {})
        status = hist.get("status", {})
        if status.get("status_str") == "error":
            errs = [m[1] for m in status.get("messages", []) if m[0] == "execution_error"]
            raise RuntimeError(json.dumps(errs)[:1500] if errs else "ComfyUI reported an error")
        files = []
        for out in hist.get("outputs", {}).values():
            for item in out.get("images", []) + out.get("gifs", []) + out.get("videos", []):
                if item.get("type") != "output":
                    continue
                files.append(item)
        if not files:
            raise RuntimeError("ComfyUI finished without output files")
        dest_dir = project_dir(job.project_id) / "generated"
        dest_dir.mkdir(exist_ok=True)
        assets = []
        for item in files:
            r = await c.get(f"{url}/view", params={"filename": item["filename"], "subfolder": item.get("subfolder", ""),
                                                   "type": "output"}, timeout=300)
            r.raise_for_status()
            dest = safe_output_path(dest_dir, job.id, item["filename"])
            dest.write_bytes(r.content)
            kind = "video" if dest.suffix.lower() in (".mp4", ".webm", ".mov", ".gif") else "image"
            with db.session() as s:
                a = db.Asset(project_id=job.project_id, kind=kind, path=str(dest), source="comfy",
                             meta={"job_id": job.id, "template": t.id, "params": {k: v for k, v in params.items() if k != "image"},
                                   "workflow": workflow, "bytes": dest.stat().st_size},
                             tags=[t.kind, t.id])
                s.add(a)
                s.commit()
                assets.append(a.id)
        _update(job.id, status="done", progress=1.0, finished_at=_now(),
                result={"prompt_id": pid, "assets": assets, "seed": params["seed"]})
        log.info("job %s done, %d file(s)", job.id, len(assets))


async def loop() -> None:
    """Runs forever inside the core's lifespan."""
    # jobs left 'running' by a previous core process cannot be resumed reliably
    with db.session() as s:
        for j in s.scalars(select(db.Job).where(db.Job.engine == "comfy", db.Job.status == "running")):
            j.status, j.error, j.finished_at = "failed", "ZULA core restarted while the job was running", _now()
        s.commit()
    while True:
        with db.session() as s:
            job = s.scalars(select(db.Job).where(db.Job.engine == "comfy", db.Job.status == "queued")
                            .order_by(db.Job.created_at)).first()
        if job is None:
            _wake.clear()
            try:
                await asyncio.wait_for(_wake.wait(), timeout=5)
            except asyncio.TimeoutError:
                pass
            continue
        if not (await comfy.status()).get("online"):
            _update(job.id, error="waiting for ComfyUI")
            await asyncio.sleep(5)
            continue
        try:
            _update(job.id, error="")
            await _run(job)
        except Interrupted:
            if _status(job.id) != "cancelled":
                _update(job.id, status="cancelled", finished_at=_now())
        except Exception as e:  # noqa: BLE001 – any failure must end up on the job, not kill the loop
            log.exception("job %s failed", job.id)
            if _status(job.id) != "cancelled":
                _update(job.id, status="failed", error=f"{type(e).__name__}: {e}"[:2000], finished_at=_now())
        finally:
            _current.clear()
