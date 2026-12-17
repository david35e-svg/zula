# ZULA – Development Roadmap

Status legend: ✅ done & tested · 🔧 in progress · ⏳ planned

| Phase | Scope | Status |
|---|---|---|
| 1 | Audit, hardware, repository intelligence, architecture docs | 🔧 (24 of 80 repos await GitHub API reset / `gh auth login`) |
| 1b | ComfyUI video node pack (VHS, KJNodes, RIFE, GGUF, AnimateDiff, ControlNet) | 🔧 installed, load test pending |
| 2 | Desktop foundation: Electron+React shell, FastAPI core, SQLite, projects, settings, he/en, logging, `zula` CLI | ✅ 2026-12-17 (see below) |
| 3 | Control Room dashboard (live hardware + ComfyUI status) | ✅ basic version 2026-12-17; recent media & job queue come with phases 4–5 |
| 4 | ComfyUI Bridge (health, models, nodes, queue, ws progress, outputs, interrupt) | ⏳ |
| 5 | First real workflow: SDXL text-to-image (Juggernaut XL) → preview → saved to Asset Vault | ⏳ |
| 6 | Repository Intelligence screen inside the app | ⏳ |
| 7 | Photo Restoration (Real-ESRGAN/GFPGAN/CodeFormer via ComfyUI) | ⏳ |
| 8 | Image-to-video / text-to-video (Wan 2.2 GGUF + lightx2v, needs model download approval) | ⏳ |
| 9 | Storyboard + Character Studio | ⏳ |
| 10 | Video Editor (timeline, FFmpeg render) | ⏳ |
| 11 | Sound Studio (STT faster-whisper, Hebrew TTS evaluation) | ⏳ |
| 12 | Presentation Studio (Remotion/PptxGenJS) | ⏳ |
| 13 | Cloud Engine | ⏳ |
| 14 | Flagship: birthday film for the user's mother | ⏳ |

## Phase 2 – what was built and tested (2026-12-17)

| Piece | Where | Tested |
|---|---|---|
| ZULA Core (FastAPI, 127.0.0.1:8765) | `backend/zula/main.py` | 10 pytest tests pass (projects CRUD, delete keeps files, validation, settings, UTC timestamps, ComfyUI offline reported honestly, backup, WebSocket) |
| SQLite DB + data folder | `D:\ZULA_DATA` (`zula.db`, projects/, vault/, backups/, logs/) | via tests + live use |
| Hardware detection | `backend/zula/hardware.py` | live: RTX 3070 8 GB, i7-10700, 32 GB, 3 disks, profile `local_balanced` |
| ComfyUI status + models | `backend/zula/comfy.py` | live against ComfyUI 0.28 on :8188 (9 models listed) |
| `zula` CLI | `backend/zula/cli.py`, shim `bin/zula.cmd` (user PATH) | start, stop, status, doctor (9/9 OK), system, gpu, projects, models, backup, logs |
| Desktop app | `app/` (Electron 45, React 19, Vite 8, Tailwind 4, Framer Motion, Lucide) | `tsc` clean, build OK; window opens, auto-starts core when absent, stops it on exit, reuses a running core |
| UI | Control Room, Projects (create/edit/delete), ComfyUI, Settings (language, ComfyUI URL/path, DB backup, tools) | checked in browser at 1440×900, Hebrew RTL and English LTR |

Departments not yet built are listed in the sidebar marked **בפיתוח / In dev** and open a page that states the
planned phase – no buttons without a backend.

Not done yet in phase 2: Windows installer (phase 9), Alembic migrations (schema still created with `create_all`),
in-app terminal panel (the `zula` CLI works in PowerShell), secure credential storage (keyring dependency is in, no
secrets stored yet).

## Milestone 1 acceptance (must pass end-to-end before video work)
1. App launches from `npm run dev` and from the `zula start` CLI.
2. Dashboard shows real GPU/VRAM/CPU/RAM/disk.
3. Create/rename/delete project (delete never touches media).
4. ComfyUI status online/offline is real; model list and workflow list come from ComfyUI.
5. Generate one SDXL image with live progress, preview, saved to vault and shown in the asset library.

## Decisions requiring the user
- Downloading large models (Wan 2.2 base GGUF ~9–10 GB, T5 encoder ~5 GB, etc.) – sizes shown first.
- Which Firebase project (if any) ZULA should use.
- `gh auth login` to finish repository verification faster.
