"""ComfyUI Bridge - phase-2 subset: status and model listing via the official HTTP API.
Queue, prompt submission and WebSocket progress are added in phase 4."""
from __future__ import annotations

import httpx

from . import db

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


async def models(url: str | None = None) -> dict[str, list[str]]:
    url = (url or base_url()).rstrip("/")
    out: dict[str, list[str]] = {}
    async with httpx.AsyncClient(timeout=10) as c:
        for folder in MODEL_FOLDERS:
            r = await c.get(f"{url}/models/{folder}")
            if r.status_code == 200:
                out[folder] = r.json()
    return out
