# legacy/

Earlier parallel versions of ZULA, kept unchanged for reference after the merge on 2026-12-17
(see [docs/MERGE_PLAN.md](../docs/MERGE_PLAN.md)). Nothing here is built or run by ZULA.

| Folder | What it was | What was carried into ZULA |
|---|---|---|
| `chatgpt-prototype/` | Version B: the root Vite app (`src/App.tsx` video-editor screen), `desktop/main.cjs`, `backend/app.py` (jobs table), NSIS installer config in `package.json` | Video editor screen → `app/src/renderer/src/pages/VideoEditor.tsx`; jobs API → `backend/zula` `/api/jobs`; installer config → `app/package.json` `build` |
| `desktop-shell-c/` | Version C: a local Electron 33 shell that called the ZULA core API | Nothing new (it duplicated `app/`); kept for history |

The active application is `app/` (desktop) + `backend/zula/` (core). Full pre-merge backup:
`D:\ZULA_BACKUPS\2026-12-17_premerge`.
