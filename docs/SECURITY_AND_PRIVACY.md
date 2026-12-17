# ZULA – Security & Privacy

- Backend binds to `127.0.0.1` only. ComfyUI is run with `--listen 127.0.0.1`.
- **Local token:** every `/api` request needs header `X-Zula-Token`; the WebSocket needs `?token=` and an allowed
  Origin. The token is a random secret in `%LOCALAPPDATA%\ZULA\token` (created with O_EXCL, ACL limited to the
  current user with `icacls /inheritance:r`), read by the CLI and by Electron's main process and handed to the
  renderer through preload IPC. This blocks other websites open in the user's browser – and other Windows users –
  from driving the core (CSRF), even though it listens on localhost.
- **Media files** are served by `/api/assets/{id}/file` with the same token header; the renderer fetches them and
  plays them from `blob:` URLs (CSP `media-src 'self' blob:`), so the token never appears in a URL.
- **Uploads** (`/api/assets/upload`): extension allow-list (image/video/audio), file name sanitised, always written
  to a new unique name inside the project folder – an existing file is never overwritten. The user's original is
  only read.
- **ComfyUI start/stop:** ZULA runs only `<comfy_path>\python_embeded\python.exe ComfyUI\main.py --listen 127.0.0.1`;
  the `comfy_path` setting is rejected unless it is a real ComfyUI Portable folder. Stop only kills a process ZULA
  itself started (pid file + matching executable), never a ComfyUI the user started by hand.
- **CORS:** only `app://zula` (the built app), and the two local dev servers (:5173, :5199). `null` and `file://`
  are not allowed – the built renderer is served from the `app://zula` protocol for that reason.
- **DNS rebinding:** `TrustedHostMiddleware` accepts only `127.0.0.1` / `localhost` Host headers.
- **SSRF:** the ComfyUI URL setting must point at this computer (loopback). A remote ComfyUI will be added later as
  an explicit, user-confirmed remote engine.
- Tests for all of the above: `backend/tests/test_api.py` (security section).
- API keys (cloud GPU, TTS providers, HF token) live in Windows Credential Manager via `keyring`; never in
  SQLite, settings files, logs or git. `.env` files are git-ignored.
- Electron renderer: `contextIsolation`, no `nodeIntegration`, no remote content, strict CSP.
- The in-app terminal runs only `zula` subcommands from an allow-list – never a raw shell.
- Workflows imported from outside are **validated, not auto-run**: unknown node classes or missing models are
  listed and the user decides.
- Custom nodes / models are installed only after the user approves the specific item (name, source, size, license).
- Paid cloud jobs: `estimate()` → user confirms the amount → `submit()`. No silent retries that cost money.
- Media: originals are never modified or deleted by ZULA; edits create new assets. Project delete removes DB
  records only and asks separately about files.
- Voice cloning requires a consent record (owner name, date, scope, recording) stored with the voice profile.
- Audit log of installs, deletions, cloud submissions and voice-consent events in `ZULA_DATA/logs/audit.log`.

## Changes made to the machine so far (2026-12-17)
1. Cloned repo to `C:\ZULA`.
2. Installed 9 ComfyUI custom nodes + their pip deps into ComfyUI's embedded Python (backup in
   `E:\ComfyUI_windows_portable_nvidia\zula_backups\2026-12-17_before_nodes`).
3. Installed FFmpeg 9.1 (Gyan full build, GPL) per-user via winget; added to user PATH.
4. Installed 22 more ComfyUI custom nodes (backup `zula_backups\2026-12-17_before_nodes2`).
5. Updated ComfyUI core 700821e (2026-07-15) → v0.49.2 (backup branch `zula-before-update` in the ComfyUI git
   repo, pip freeze in `zula_backups\2026-12-17_before_core_update`). Rollback: `git checkout zula-before-update`.
6. Added Python 3.13 `include\` and `libs\` (headers/import libs from triton-windows' release) to
   `python_embeded`, and installed `triton-windows 3.9.0.post30` (matches torch 2.13). Test kernel ran on the GPU.
7. Downloading ~81 GB of video/audio/restoration models into ComfyUI's `models\` (sha256-verified,
   `tools/models/download_models.py`, log `zula_backups\model_download.log`).
8. `python-multipart` added to the ZULA backend venv; `electron-builder` added to `app/` dev dependencies.
