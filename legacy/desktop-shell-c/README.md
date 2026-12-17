# ZULA Desktop shell

Windows-first Electron + React + TypeScript desktop shell for the ZULA Core API.

## Development

Requirements: Node.js 20.19+ (the current machine has Node 26), Python 3.12+, and the backend dependencies from `../backend/pyproject.toml`.

```powershell
npm install
npm run dev
```

Electron starts the local FastAPI service at `127.0.0.1:8765` and loads the Vite renderer. The UI reads actual system, project and ComfyUI status from that API. Project deletion removes only its database record; media stays on disk.

For a renderer build:

```powershell
npm run build
```

The first shell includes the Control Room, project create/rename/delete, Hebrew/English direction switching, hardware and ComfyUI status. Department screens beyond the dashboard are navigation placeholders for later phases. An installer and production backend packaging are not included yet.
