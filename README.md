# ZULA

A personal AI creative and production studio for Windows: image, video, film, sound, voice, presentations, and editing, all in one desktop app on top of a local ComfyUI.

**Status:** Phases 1–2 are done: the audit, and a working desktop app with a local backend, live hardware dashboard, projects, ComfyUI status, and the `zula` command. Image generation comes next (phases 4–5).

## Running it
```powershell
# first time only
cd C:\ZULA\backend; py -3.14 -m venv .venv; .\.venv\Scripts\python.exe -m pip install -e ".[dev]"
cd C:\ZULA\app; npm install

# the desktop app (starts the backend by itself)
cd C:\ZULA\app; npm run dev

# from any PowerShell
zula doctor
zula status
```
Tests: `cd C:\ZULA\backend; .\.venv\Scripts\python.exe -m pytest`

Data (database, media, backups, logs) lives in `D:\ZULA_DATA`, not in the repo.

| Document | Contents |
|---|---|
| [docs/ZULA_PROJECT_AUDIT.md](docs/ZULA_PROJECT_AUDIT.md) | What exists, what was installed, how to roll back |
| [docs/HARDWARE_COMPATIBILITY.md](docs/HARDWARE_COMPATIBILITY.md) | RTX 3070 8 GB, execution profiles |
| [docs/ZULA_ARCHITECTURE.md](docs/ZULA_ARCHITECTURE.md) | Architecture, modules, storage, ComfyUI API |
| [docs/ZULA_DEVELOPMENT_ROADMAP.md](docs/ZULA_DEVELOPMENT_ROADMAP.md) | Phases and acceptance criteria |
| [docs/research/REPOSITORY_CATALOG.md](docs/research/REPOSITORY_CATALOG.md) | 80 repositories with live GitHub data and assessments |
| [docs/research/REPOSITORY_LICENSE_AUDIT.md](docs/research/REPOSITORY_LICENSE_AUDIT.md) | Code and model-weight licenses |
| [docs/research/HEBREW_TTS_EVALUATION.md](docs/research/HEBREW_TTS_EVALUATION.md) | Hebrew speech candidates and test plan |
| [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) | Security rules and a log of changes to this machine |

## Refreshing the repository data
```powershell
python tools/repo_intel/fetch_repos.py    # resumable; set GH_TOKEN to lift the 60/hour limit
python tools/repo_intel/build_catalog.py
```
