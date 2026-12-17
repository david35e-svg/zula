"""ZULA Terminal - `zula <command>`. Every command does real work; unknown commands are refused."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import httpx

from . import __version__, config, hardware

PID_FILE = lambda: config.zula_home() / "run" / "core.pid"  # noqa: E731
GOLD, DIM, RED, GREEN, RESET = "\033[38;5;179m", "\033[2m", "\033[31m", "\033[32m", "\033[0m"


def _headers() -> dict:
    return {"X-Zula-Token": config.token()}


def _api(method: str, path: str, **kw):
    try:
        r = httpx.request(method, config.api_url() + path, timeout=kw.pop("timeout", 10), headers=_headers(), **kw)
    except httpx.ConnectError:
        sys.exit(f"{RED}ZULA core is not running.{RESET} Start it with: zula start")
    if r.status_code >= 400:
        sys.exit(f"{RED}Error {r.status_code}:{RESET} {r.text}")
    return r.json()


def _running() -> bool:
    try:
        return httpx.get(config.api_url() + "/api/health", timeout=1.5, headers=_headers()).status_code == 200
    except httpx.HTTPError:
        return False


def ok(b: bool) -> str:
    return f"{GREEN}OK{RESET}" if b else f"{RED}MISSING{RESET}"


# ---------- commands ----------

def _record_backend_path() -> None:
    """Lets an installed ZULA app (no bundled core yet) find this backend. Lives next to the token."""
    p = config.token_path().parent / "backend_path"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(str(Path(__file__).resolve().parent.parent), encoding="utf-8")


def cmd_start(a):
    _record_backend_path()
    if _running():
        print(f"ZULA core already running at {config.api_url()}"); return
    log = open(config.zula_home() / "logs" / "core-stdout.log", "a", encoding="utf-8")
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) | getattr(subprocess, "DETACHED_PROCESS", 0)
    p = subprocess.Popen([sys.executable, "-m", "uvicorn", "zula.main:app", "--host", config.HOST,
                          "--port", str(config.PORT), "--log-level", "warning"],
                         stdout=log, stderr=log, stdin=subprocess.DEVNULL, creationflags=flags)
    PID_FILE().write_text(str(p.pid))
    for _ in range(40):
        if _running():
            print(f"{GREEN}ZULA core started{RESET} (pid {p.pid}) at {config.api_url()}"); return
        time.sleep(0.25)
    sys.exit(f"{RED}Core did not respond within 10 s.{RESET} See: zula logs")


def cmd_stop(a):
    pf = PID_FILE()
    if not pf.exists():
        print("No ZULA core pid file; nothing to stop." + (" (A core is answering - it was started by the desktop app.)" if _running() else ""))
        return
    pid = int(pf.read_text())
    import psutil
    try:
        proc = psutil.Process(pid)
        if "python" not in proc.name().lower():
            sys.exit(f"pid {pid} is not a python process ({proc.name()}); refusing to kill.")
        proc.terminate(); proc.wait(5)
        print(f"Stopped ZULA core (pid {pid}).")
    except psutil.NoSuchProcess:
        print("Core process already gone.")
    pf.unlink(missing_ok=True)


def cmd_status(a):
    up = _running()
    print(f"{GOLD}ZULA{RESET} {__version__}   core: {'running' if up else 'stopped'}   {config.api_url()}")
    print(f"home: {config.zula_home()}")
    if up:
        c = _api("GET", "/api/comfy/status")
        if c["online"]:
            print(f"ComfyUI: {GREEN}online{RESET} {c['url']}  v{c['version']}  queue {c['queue_running']} running / {c['queue_pending']} pending")
        else:
            print(f"ComfyUI: {RED}offline{RESET} {c['url']}")
        n = len(_api("GET", "/api/projects"))
        print(f"projects: {n}")


def cmd_system(a):
    s = hardware.snapshot()
    if a.json:
        print(json.dumps(s, indent=2, ensure_ascii=False)); return
    print(f"OS   {s['os']}")
    print(f"CPU  {s['cpu']['name']}  {s['cpu']['cores']}C/{s['cpu']['threads']}T")
    print(f"RAM  {s['ram']['used_gb']} / {s['ram']['total_gb']} GB ({s['ram']['percent']}%)")
    _print_gpus(s["gpus"])
    for d in s["disks"]:
        print(f"DISK {d['mount']}  {d['free_gb']} GB free of {d['total_gb']} GB")
    print(f"Profile: {GOLD}{s['profile']}{RESET}")


def _print_gpus(gs):
    if not gs:
        print("GPU  none detected (nvidia-smi not found)"); return
    for g in gs:
        print(f"GPU{g['index']} {g['name']}  VRAM {g['vram_used_mb']:.0f}/{g['vram_total_mb']:.0f} MB  "
              f"util {g['utilization']:.0f}%  {g['temperature']:.0f}°C  driver {g['driver']}")


def cmd_gpu(a):
    _print_gpus(hardware.gpus())


def cmd_doctor(a):
    print(f"{GOLD}ZULA doctor{RESET}")
    home = config.zula_home()
    checks = []
    checks.append(("Python " + sys.version.split()[0], sys.version_info >= (3, 12)))
    checks.append((f"ZULA home writable ({home})", os.access(home, os.W_OK)))
    for tool in ("ffmpeg", "ffprobe", "nvidia-smi"):
        checks.append((f"{tool} on PATH", shutil.which(tool) is not None))
    gs = hardware.gpus()
    checks.append((f"NVIDIA GPU ({gs[0]['name']}, {gs[0]['vram_total_mb']:.0f} MB)" if gs else "NVIDIA GPU", bool(gs)))
    free = shutil.disk_usage(home).free / 1e9
    checks.append((f"Free space on ZULA home drive: {free:.0f} GB (need ≥ 50)", free >= 50))
    up = _running()
    checks.append(("ZULA core running", up))
    if up:
        c = _api("GET", "/api/comfy/status")
        checks.append((f"ComfyUI reachable at {c['url']}", c["online"]))
    for label, good in checks:
        print(f"  [{ok(good)}] {label}")
    if not all(g for _, g in checks):
        sys.exit(1)


def cmd_projects(a):
    if a.action == "create":
        if not a.name:
            sys.exit("usage: zula projects create NAME [--type film]")
        p = _api("POST", "/api/projects", json={"name": a.name, "type": a.type})
        print(f"Created project {p['id']}  {p['name']} ({p['type']})"); return
    rows = _api("GET", "/api/projects")
    if not rows:
        print("No projects yet. Create one: zula projects create \"My film\""); return
    for p in rows:
        print(f"{p['id']}  {p['type']:<12} {p['name']}  {DIM}{p['updated_at'][:16]}{RESET}")


def cmd_models(a):
    m = _api("GET", "/api/comfy/models", timeout=30)
    for folder, files in m.items():
        if files:
            print(f"{GOLD}{folder}{RESET}")
            for f in files:
                print(f"  {f}")


def cmd_backup(a):
    r = _api("POST", "/api/backup")
    print(f"Database backup: {r['path']} ({r['bytes']/1024:.0f} KB)")


def cmd_logs(a):
    f = config.zula_home() / "logs" / "zula.log"
    if not f.exists():
        print("No log yet."); return
    lines = f.read_text(encoding="utf-8", errors="replace").splitlines()
    print("\n".join(lines[-a.n:]))


def main(argv=None):
    p = argparse.ArgumentParser(prog="zula", description="ZULA Terminal")
    p.add_argument("--version", action="version", version=f"zula {__version__}")
    sub = p.add_subparsers(dest="cmd")
    sub.add_parser("start", help="start the ZULA core service")
    sub.add_parser("stop", help="stop the ZULA core started by `zula start`")
    sub.add_parser("status", help="core, ComfyUI and project status")
    sub.add_parser("doctor", help="check the environment")
    sp = sub.add_parser("system", help="hardware report"); sp.add_argument("--json", action="store_true")
    sub.add_parser("gpu", help="GPU and VRAM")
    sp = sub.add_parser("projects", help="list or create projects")
    sp.add_argument("action", nargs="?", choices=["list", "create"], default="list")
    sp.add_argument("name", nargs="?"); sp.add_argument("--type", default="film")
    sub.add_parser("models", help="models available in ComfyUI")
    sub.add_parser("backup", help="back up the ZULA database")
    sp = sub.add_parser("logs", help="show the core log"); sp.add_argument("-n", type=int, default=40)
    a = p.parse_args(argv)
    if not a.cmd:
        cmd_status(a); print(f"\n{DIM}Commands: start stop status doctor system gpu projects models backup logs   (zula -h){RESET}")
        return
    if sys.platform == "win32":
        os.system("")  # enable ANSI colours in the Windows console
    globals()[f"cmd_{a.cmd}"](a)


if __name__ == "__main__":
    main()
