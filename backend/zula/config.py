"""Paths and constants. ZULA_HOME holds the database, media vault, logs and backups."""
import os
import subprocess
import sys
from pathlib import Path

HOST = "127.0.0.1"
PORT = int(os.environ.get("ZULA_PORT", "8765"))
DEFAULT_COMFY_URL = "http://127.0.0.1:8188"
DEFAULT_COMFY_PATH = r"E:\ComfyUI_windows_portable_nvidia\ComfyUI_windows_portable"


def zula_home() -> Path:
    env = os.environ.get("ZULA_HOME")
    if env:
        home = Path(env)
    elif Path("D:/").exists():
        home = Path("D:/ZULA_DATA")
    else:
        home = Path.home() / "ZULA_DATA"
    for sub in ("projects", "vault/originals", "vault/generated", "vault/thumbs", "backups", "logs", "run"):
        (home / sub).mkdir(parents=True, exist_ok=True)
    return home


def token_path() -> Path:
    """Kept in the per-user profile (not ZULA_HOME, which may sit on a shared data drive with broad ACLs)."""
    if sys.platform == "win32":
        return Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local")) / "ZULA" / "token"
    return Path.home() / ".config" / "zula" / "token"


def _restrict_to_owner(p: Path) -> None:
    if sys.platform == "win32":
        user = os.environ.get("USERNAME")
        if user:  # drop inherited ACEs, grant only the current user
            subprocess.run(["icacls", str(p), "/inheritance:r", "/grant:r", f"{user}:F"],
                           capture_output=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    else:
        os.chmod(p, 0o600)


def token() -> str:
    """Per-user secret every local client (Electron, CLI) must send. Stops other websites in the
    user's browser from driving the core (CSRF / DNS rebinding). ZULA_TOKEN env overrides (tests)."""
    env = os.environ.get("ZULA_TOKEN")
    if env:
        return env
    p = token_path()
    if not p.exists():
        import secrets
        p.parent.mkdir(parents=True, exist_ok=True)
        if sys.platform != "win32":
            os.chmod(p.parent, 0o700)
        try:
            fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:  # another process created it first
            return p.read_text(encoding="utf-8").strip()
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(secrets.token_urlsafe(32))
        _restrict_to_owner(p)
        old = zula_home() / "run" / "token"  # location used before 2026-12-17 fix
        old.unlink(missing_ok=True)
    return p.read_text(encoding="utf-8").strip()


LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}
ALLOWED_ORIGINS = [
    "app://zula",                 # packaged / built Electron renderer
    "http://localhost:5173", "http://127.0.0.1:5173",  # electron-vite dev server
    "http://localhost:5199", "http://127.0.0.1:5199",  # renderer-in-browser dev server
]


def db_path() -> Path:
    return zula_home() / "zula.db"


def api_url() -> str:
    return f"http://{HOST}:{PORT}"
