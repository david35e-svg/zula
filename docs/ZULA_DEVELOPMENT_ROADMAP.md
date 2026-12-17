# ZULA – Development Roadmap

Status legend: ✅ done & tested · 🔧 in progress · ⏳ planned

| Phase | Scope | Status |
|---|---|---|
| 1 | Audit, hardware, repository intelligence, architecture docs | ✅ all 80 repos fetched and assessed |
| 1b | ComfyUI node packs (31 packs, 3819 node classes on ComfyUI 0.49.2) + triton | ✅ load test: 0 failures |
| 2 | Desktop foundation: Electron+React shell, FastAPI core, SQLite, projects, settings, he/en, logging, `zula` CLI | ✅ 2026-12-17 (see below) |
| 3 | Control Room dashboard (live hardware + ComfyUI status) | ✅ basic version 2026-12-17; recent media & job queue come with phases 4–5 |
| 4 | ComfyUI Bridge (templates, queue, ws progress, outputs, interrupt, start/stop/autostart) + Visual Lab screen | ✅ 2026-12-17 (see below) |
| 5 | First real workflow: SDXL text-to-image → preview → saved to project | ✅ generated in the app; full Asset Vault screen still ⏳ |
| 6 | Repository Intelligence screen inside the app | ⏳ |
| 7 | Photo Restoration (Real-ESRGAN/GFPGAN/CodeFormer via ComfyUI) | ⏳ |
| 8 | Image-to-video / text-to-video (Wan 2.2 GGUF + lightx2v, needs model download approval) | ⏳ |
| 9 | Storyboard + Character Studio | ⏳ |
| 10 | Video Editor (timeline, FFmpeg render) | ⏳ |
| 11 | Sound Studio (STT faster-whisper, Hebrew TTS evaluation) | ⏳ |
| 12 | Presentation Studio (Remotion/PptxGenJS) | ⏳ |
| 13 | Cloud Engine | ⏳ |
| 14 | Flagship: birthday film for the user's mother | ⏳ |

## Phase 4 – ComfyUI bridge (2026-12-17)

| Piece | Where | Tested |
|---|---|---|
| Templates (SDXL image; Wan 2.2 5B T2V/I2V; Wan 2.2 14B GGUF T2V/I2V with lightx2v 4-step) | `backend/zula/templates.py` | SDXL: real images twice (72 s and 88 s incl. model load, ComfyUI 0.28 and 0.49.2). Wan 2.2 5B T2V: real 832×480, 49-frame h264 video in 270 s (≈150 s first model load, ≈90 s sampling at 20 steps). 5B I2V and 14B: models still downloading |
| Runner: queue → /prompt → ws progress → /history → copy outputs to `projects/<id>/generated` → assets | `backend/zula/runner.py` | live + tests |
| API: `/api/comfy/templates` (with missing models), `/api/generate`, `/api/jobs/{id}/cancel` (→ /interrupt), `/api/assets`, `/api/assets/upload`, `/api/assets/{id}/file`, `/api/comfy/start`, `/api/comfy/stop` | `backend/zula/main.py` | 21 pytest tests |
| ComfyUI autostart with ZULA core | `comfy.start()` in lifespan, setting `comfy_autostart` | core restart started ComfyUI in ~45 s; stop/start via API |
| Visual Lab screen | `app/src/renderer/src/pages/Generate.tsx` | in the real Electron window: prompt → Generate → live % → result in gallery |
| Windows installer | `npm run dist` → `app/release/ZULA-Setup-0.1.0.exe` (NSIS, 122 MB) | unpacked build launched, started the core itself, connected to ComfyUI |

Installer limitation until phase 9: the Python core is not bundled; the installed app finds it through
`%LOCALAPPDATA%\ZULA\backend_path` (written by `zula start`), so it works on this computer only.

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
- Which Firebase project (if any) ZULA should use.
- Whether to push the local branch `phase1-audit` to GitHub (needs `gh auth login` or a git credential).
- ultralytics (pulled in by Impact-Subpack) is AGPL-3.0: fine for local use, must be revisited before distributing ZULA commercially.
