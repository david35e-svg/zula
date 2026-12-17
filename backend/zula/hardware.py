"""Real hardware detection: nvidia-smi for GPU, psutil for CPU/RAM/disk. Nothing is assumed."""
from __future__ import annotations

import platform
import shutil
import subprocess
import sys

import psutil

_GPU_FIELDS = "name,memory.total,memory.used,memory.free,utilization.gpu,temperature.gpu,driver_version"
_cpu_name: str | None = None


def cpu_name() -> str:
    global _cpu_name
    if _cpu_name is None:
        _cpu_name = platform.processor()
        if sys.platform == "win32":
            try:
                import winreg
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as k:
                    _cpu_name = winreg.QueryValueEx(k, "ProcessorNameString")[0].strip()
            except OSError:
                pass
    return _cpu_name


def gpus() -> list[dict]:
    exe = shutil.which("nvidia-smi")
    if not exe:
        return []
    try:
        out = subprocess.run([exe, f"--query-gpu={_GPU_FIELDS}", "--format=csv,noheader,nounits"],
                             capture_output=True, text=True, timeout=5,
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
    except (OSError, subprocess.TimeoutExpired):
        return []
    result = []
    for i, line in enumerate(l for l in out.strip().splitlines() if l.strip()):
        p = [x.strip() for x in line.split(",")]

        def num(v):
            try:
                return float(v)
            except ValueError:
                return None
        result.append({
            "index": i, "name": p[0], "vram_total_mb": num(p[1]), "vram_used_mb": num(p[2]),
            "vram_free_mb": num(p[3]), "utilization": num(p[4]), "temperature": num(p[5]), "driver": p[6],
        })
    return result


def disks() -> list[dict]:
    res = []
    for part in psutil.disk_partitions(all=False):
        if "cdrom" in part.opts or not part.fstype:
            continue
        try:
            u = psutil.disk_usage(part.mountpoint)
        except OSError:
            continue
        res.append({"mount": part.mountpoint, "total_gb": round(u.total / 1e9, 1),
                    "free_gb": round(u.free / 1e9, 1), "percent": u.percent})
    return res


def profile_for(vram_mb: float | None) -> str:
    if not vram_mb:
        return "cloud"
    if vram_mb < 7500:
        return "local_lite"
    if vram_mb < 15000:
        return "local_balanced"
    return "local_cinema"


def snapshot() -> dict:
    vm = psutil.virtual_memory()
    g = gpus()
    return {
        "os": f"{platform.system()} {platform.release()} ({platform.version()})",
        "cpu": {"name": cpu_name(), "cores": psutil.cpu_count(logical=False),
                "threads": psutil.cpu_count(), "percent": psutil.cpu_percent(interval=None)},
        "ram": {"total_gb": round(vm.total / 1e9, 1), "used_gb": round(vm.used / 1e9, 1), "percent": vm.percent},
        "gpus": g,
        "disks": disks(),
        "profile": profile_for(g[0]["vram_total_mb"] if g else None),
    }
