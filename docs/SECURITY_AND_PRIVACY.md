# ZULA – Security & Privacy

- Backend binds to `127.0.0.1` only. ComfyUI is run with `--listen 127.0.0.1`.
- **Local token:** every `/api` request needs header `X-Zula-Token`; the WebSocket needs `?token=` and an allowed
  Origin. The token is a random secret in `ZULA_DATA\run\token`, read by the CLI and by Electron's main process and
  handed to the renderer through preload IPC. This blocks other websites open in the user's browser from driving
  the core (CSRF), even though it listens on localhost.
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
