"""ComfyUI Bridge: status, models, start/stop of the user's existing ComfyUI Portable, interrupt.
Prompt submission and progress live in runner.py."""
from __future__ import annotations

import logging
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

import httpx
import psutil

from . import config, db

log = logging.getLogger("zula.comfy")

MODEL_FOLDERS = ("checkpoints", "diffusion_models", "unet_gguf", "loras", "vae", "text_encoders", "upscale_models", "controlnet")


def base_url() -> str:
    return db.get_settings()["comfy_url"].rstrip("/")


async def status(url: str | None = None) -> dict:
    url = (url or base_url()).rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=3) as c:
            r = await c.get(f"{url}/system_stats")
            r.raise_for_status()
            data = r.json()
            q = (await c.get(f"{url}/queue")).json()
    except (httpx.HTTPError, ValueError) as e:
        return {"online": False, "url": url, "error": type(e).__name__}
    sysd = data.get("system", {})
    return {
        "online": True, "url": url,
        "version": sysd.get("comfyui_version"),
        "python": (sysd.get("python_version") or "").split(" ")[0],
        "pytorch": sysd.get("pytorch_version"),
        "devices": data.get("devices", []),
        "queue_running": len(q.get("queue_running", [])),
        "queue_pending": len(q.get("queue_pending", [])),
    }


def _pid_file() -> Path:
    return config.zula_home() / "run" / "comfyui.pid"


def install_paths(comfy_path: str | None = None) -> tuple[Path, Path]:
    """python_embeded\\python.exe and ComfyUI\\main.py of a ComfyUI Portable folder; raises if it is not one."""
    root = Path(comfy_path or db.get_settings()["comfy_path"])
    py, main = root / "python_embeded" / "python.exe", root / "ComfyUI" / "main.py"
    if not (py.is_file() and main.is_file()):
        raise FileNotFoundError(f"not a ComfyUI Portable folder: {root}")
    return py, main


def _our_process() -> psutil.Process | None:
    try:
        pid = int(_pid_file().read_text())
        p = psutil.Process(pid)
        py, _ = install_paths()
        return p if Path(p.exe()).resolve() == py.resolve() else None
    except (FileNotFoundError, ValueError, psutil.Error):
        return None


async def start() -> dict:
    """Starts the user's existing ComfyUI Portable (never a different install) on the configured loopback port."""
    st = await status()
    if st["online"]:
        return {"started": False, "reason": "already running", **st}
    py, main = install_paths()
    port = urlparse(base_url()).port or 8188
    log_path = config.zula_home() / "logs" / "comfyui.log"
    flags = 0
    if sys.platform == "win32":
        flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
    with log_path.open("ab") as out:
        proc = subprocess.Popen(
            [str(py), "-s", "-u", str(main), "--windows-standalone-build", "--listen", "127.0.0.1", "--port", str(port),
             "--disable-auto-launch"],
            cwd=str(main.parent.parent), stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=flags)
    _pid_file().write_text(str(proc.pid))
    log.info("ComfyUI started pid %s port %s", proc.pid, port)
    return {"started": True, "pid": proc.pid, "log": str(log_path)}


def stop() -> dict:
    """Stops only a ComfyUI that ZULA itself started (pid file + matching executable)."""
    p = _our_process()
    if not p:
        return {"stopped": False, "reason": "no ComfyUI started by ZULA is running"}
    for c in p.children(recursive=True):
        c.kill()
    p.kill()
    _pid_file().unlink(missing_ok=True)
    log.info("ComfyUI stopped pid %s", p.pid)
    return {"stopped": True, "pid": p.pid}


async def interrupt(prompt_id: str | None = None) -> None:
    async with httpx.AsyncClient(timeout=5) as c:
        await c.post(f"{base_url()}/interrupt", json={"prompt_id": prompt_id} if prompt_id else {})


async def available(folders: set[str]) -> dict[str, set[str]]:
    async with httpx.AsyncClient(timeout=10) as c:
        out = {}
        for f in folders:
            r = await c.get(f"{base_url()}/models/{f}")
            out[f] = set(r.json()) if r.status_code == 200 else set()
        return out


async def models(url: str | None = None) -> dict[str, list[str]]:
    url = (url or base_url()).rstrip("/")
    out: dict[str, list[str]] = {}
    async with httpx.AsyncClient(timeout=10) as c:
        for folder in MODEL_FOLDERS:
            r = await c.get(f"{url}/models/{folder}")
            if r.status_code == 200:
                out[folder] = r.json()
    return out
