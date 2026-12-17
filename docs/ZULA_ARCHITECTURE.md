# ZULA – Architecture

One Windows desktop application. Internally modular services; to the user, one product.

```
┌──────────────────────────── ZULA Desktop (Electron) ────────────────────────────┐
│  React + TS + Vite + Tailwind + Framer Motion + Lucide   (he/RTL · en/LTR)      │
│  Departments: Control Room · Film Factory · Visual Lab · Photo Restoration ·    │
│  Character · Storyboard · Presentation · Video Editor · Sound Studio ·          │
│  Asset Vault · ComfyUI Manager · Cloud Engine · Terminal · Settings             │
└───────────────▲──────────────────────────────────────────────▲──────────────────┘
                │ REST (http://127.0.0.1:8765/api)              │ WebSocket /ws (events)
┌───────────────┴──────────────── ZULA Core (Python FastAPI) ───┴──────────────────┐
│ projects · assets · jobs(queue) · hardware · comfy_bridge · workflows · settings │
│ audio(engines) · video(ffmpeg) · cloud(adapters) · repo_intel · secrets · logs   │
│ SQLite (SQLAlchemy + Alembic)  ·  ZULA_HOME on disk                              │
└───────┬─────────────────────┬────────────────────┬────────────────────┬─────────┘
        │ HTTP+WS             │ subprocess         │ python adapters    │ HTTPS
   ComfyUI (E:, untouched)   FFmpeg           TTS/STT engines      Cloud GPU providers
```

## Process model
- Electron main process starts the Python core (`backend/`) as a child process on 127.0.0.1:8765 and stops it on exit.
- Renderer never touches the filesystem or shell directly; it talks to the core over HTTP/WS only.
- `contextIsolation: true`, `nodeIntegration: false`; preload exposes only window/dialog helpers.
- The `zula` CLI is a thin client of the same REST API (plus `zula start` which launches the core).

## Service boundaries (backend/zula/)
| Module | Responsibility |
|---|---|
| `db` | SQLAlchemy models + session; SQLite at `ZULA_HOME/zula.db` |
| `projects` | CRUD for projects (type: film, presentation, podcast, …) |
| `assets` | Asset Vault: register files, thumbnails, tags, provenance/license, never deletes sources |
| `jobs` | Persistent job queue; one GPU worker (serialized), CPU workers; progress events |
| `hardware` | nvidia-smi + psutil: GPU/VRAM/CPU/RAM/disk, profile selection |
| `comfy` | ComfyUI Bridge: health, system_stats, object_info, models, queue, prompt, ws progress, history, view, interrupt, free |
| `workflows` | Workflow templates (API-format JSON + parameter map + required nodes/models) and compatibility checker |
| `video` | FFmpeg locate/probe/transcode/concat/mux (Phase 10) |
| `audio` | Engine adapter registry: tts / stt / separation / denoise (Phase 4–6) |
| `cloud` | Provider adapters with `estimate()` → user approval → `submit()` (Phase 13) |
| `secrets` | Windows Credential Manager via `keyring`; never in DB or logs |
| `events` | In-process pub/sub → WebSocket broadcast |

## Storage (`ZULA_HOME`, default `D:\ZULA_DATA` if D: exists, else `%USERPROFILE%\ZULA_DATA`)
```
ZULA_DATA/
  zula.db
  projects/<project-id>/{assets,renders,exports}
  vault/originals/      # imported media, read-only by convention
  vault/generated/      # AI outputs (copied from ComfyUI output)
  vault/thumbs/
  backups/              # daily zula.db copies
  logs/
```
Originals are never modified; every edit produces a new asset with `parent_id`.

## ComfyUI Bridge contract (validated against ComfyUI 0.28 endpoints)
`GET /system_stats`, `GET /object_info`, `GET /models/{folder}`, `GET /queue`, `POST /prompt`,
`GET /history/{id}`, `GET /view?filename&subfolder&type`, `POST /interrupt`, `POST /free`,
`WS /ws?clientId=` (messages: status, execution_start, progress, executing, executed, execution_error).
Workflow compatibility = every `class_type` in the API graph exists in `/object_info`, and every referenced
model file exists in `/models/<folder>`.

## Data model (initial)
Project(id, name, type, description, created, updated) · Asset(id, project_id?, kind, path, source
[import|comfy|tts|render], parent_id?, meta JSON, license, tags, favorite, created) · Job(id, project_id?,
kind, engine, status, progress, params JSON, result JSON, error, created, started, finished) · Setting(key, value).
Later: Scene, Character, VoiceProfile(+consent), Timeline, Export.

## i18n
`he` default with `dir="rtl"` on `<html>`; `en` → `ltr`. Logical CSS properties (`ms-`, `me-`, `ps-`) only.
