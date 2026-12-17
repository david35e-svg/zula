# ZULA Desktop + Backend Foundation

## Scope
This phase establishes the Windows desktop shell and a local Python API service. It does not yet implement video rendering, ComfyUI workflow execution, GPU telemetry, model downloads, or production packaging of the Python runtime.

## Components
- Desktop shell: Electron main process in `desktop/main.cjs`.
- Secure bridge: `desktop/preload.cjs`; context isolation is enabled and Node integration is disabled.
- Frontend: existing React + Vite application.
- Local service: FastAPI on loopback only (`127.0.0.1:8765`).
- Local persistence: SQLite database under `data/zula.db`.

## Local development
1. Install Node.js LTS and Python 3.11 or newer.
2. Run `npm install`.
3. Create a Python virtual environment and activate it.
4. Run `pip install -r backend/requirements.txt`.
5. Run `npm run dev`. Electron starts the local API process and opens the Vite UI.

For backend-only work, use `npm run backend:dev`.

## Security boundaries
- The backend binds only to loopback; it is not exposed to the LAN.
- Electron uses a preload bridge with context isolation and Node integration disabled.
- Renderer code does not receive direct filesystem, shell, or Node.js access.
- Do not add arbitrary command execution or unrestricted file-system endpoints.
- External model downloads, cloud services, and paid APIs must require explicit user approval.

## Current API
- `GET /api/health`: backend readiness.
- `GET /api/system`: basic OS/Python metadata; GPU is deliberately reported as not detected until verified.
- `GET /api/jobs`: persisted local task queue.
- `POST /api/jobs`: create a queued task record.

## Next engineering phases
1. Add a typed frontend bridge and live backend connection status.
2. Add secure media import and project storage with explicit folder selection.
3. Add a real job worker and cancellation/retry semantics.
4. Integrate FFmpeg after checking its availability and license/distribution implications.
5. Connect ComfyUI through its documented local API, preserving the existing E: installation and workflows.
6. Add GPU discovery and model compatibility checks without assuming VRAM or CUDA versions.
7. Package and test the Python backend with the Windows installer; the current installer configuration is not yet a complete distributable release.
