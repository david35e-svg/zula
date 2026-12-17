# תוכנית מיזוג – ZULA אחת (בוצעה)

נכתב: 17.12.2026 · **אושרה ובוצעה באותו יום.** commits: 5e0efad (שינויי B שלא נשמרו), 5028da6 (גרסה A),
5f80531 (גרסה C), 69818ce + a3cfb12 (העברה ל-legacy/ ו-.gitignore מאוחד), daab510 (עורך וידאו, Jobs API,
הגדרות מתקין). שום קובץ לא נמחק – כולם הועברו עם `git mv`. בדיקות: 17 עוברות, tsc נקי, העורך נבדק באפליקציה
(ייבוא, ניגון, ציר זמן). לא בוצע push ל-GitHub.

## גיבוי (בוצע ואומת)
`D:\ZULA_BACKUPS\2026-12-17_premerge\`
- `ZULA\` – עותק מלא של `C:\ZULA`: 42,410 קבצים, 1.02GB, כולל `.git` ו-node_modules.
- `ZULA_DATA\` – מסד הנתונים והלוגים.
- `zula-git-all.bundle` – כל היסטוריית ה-git, ו-`git bundle verify` אישר שהוא תקין.
- `git-status-before-merge.txt`, `git-diff-before-merge.patch` – המצב המדויק לפני המיזוג.

## מה קיים היום בתיקייה – שלוש גרסאות

| | מקור | מצב ב-git | מה יש בה |
|---|---|---|---|
| **A** | Claude: `app/` + `backend/zula/` + `docs/` + `tools/` | לא נשמר (untracked) | Electron 45 + React 19 + TS. דשבורד חומרה חי, פרויקטים (CRUD), חיבור ל-ComfyUI ב-E:, הגדרות, עברית/אנגלית, CLI `zula`, טוקן אבטחה, 15 בדיקות |
| **B** | ChatGPT, ב-GitHub main (10 commits) | נשמר | `src/App.tsx` – מסך עורך וידאו (ספריית מדיה מקומית, נגן, ציר זמן ויזואלי, פאנל AI), `backend/app.py` – טבלת jobs, `desktop/main.cjs`, הגדרת מתקין NSIS ב-`package.json` |
| **C** | נוצר מקומית ב-19:21–19:26 בתיקייה `desktop/` (כנראה דרך ChatGPT) | לא נשמר | מעטפת Electron 33 שמדברת עם ה-API של גרסה A. כפילות של A, ומאז תיקון האבטחה היא כבר לא מתחברת (אין לה טוקן) |

שינויים לא שמורים בקבצים של B: `.gitignore` (+`*.egg-info/`), `package.json` (+`allowScripts` ל-electron).

## העיקרון
- **Desktop אחד:** `app/` (גרסה A). היא הכי מלאה, נבדקה, ויש בה את תיקוני האבטחה.
- **Backend אחד:** `backend/zula/` (גרסה A), על פורט 8765, מחובר ל-ComfyUI ב-`E:\ComfyUI_windows_portable_nvidia`.
- **מה שטוב ב-B ו-C מועבר לתוך A.** שום קובץ לא נמחק: כל מה שלא נכנס לגרסה הסופית עובר ל-`legacy/` עם `git mv`, כך שההיסטוריה נשמרת.

## שלבי הביצוע (אחרי אישור)

**שלב 0 – עצירה:** לעצור את העבודה של ChatGPT ב-`C:\ZULA` בזמן המיזוג, כדי שלא יהיו שני כותבים במקביל.

**שלב 1 – שמירת המצב הקיים ב-git (בלי לשנות תוכן):**
1. commit של השינויים הלא שמורים של B (`.gitignore`, `package.json`) כמו שהם.
2. commit של גרסה A כמו שהיא: מסמכי שלב 1, כלי repo-intel, `backend/zula`, `app/`, `bin/`.
3. commit של גרסה C כמו שהיא (התיקייה `desktop/` בלי node_modules ו-dist).

כך כל שלוש הגרסאות נשמרות ב-git לפני שמזיזים משהו.

**שלב 2 – העברה ל-legacy (git mv, לא מחיקה):**
- B: `src/`, `index.html`, `vite.config.ts`, `tsconfig.json`, `package.json`, `package-lock.json`, `desktop/main.cjs`, `desktop/preload.cjs`, `backend/app.py`, `backend/__init__.py`, `backend/requirements.txt`, `docs/ARCHITECTURE_DESKTOP_BACKEND.md` → `legacy/chatgpt-prototype/`
- C: `desktop/` (src, electron, README, package.json ועוד) → `legacy/desktop-shell-c/`
- `.gitignore.backup` → מאוחד לתוך `.gitignore`, ואז עובר ל-legacy.

**שלב 3 – העברת היכולות הטובות של B לתוך A:**
1. **מסך עורך הווידאו** של B → `app/src/renderer/src/pages/VideoEditor.tsx`, בעיצוב של ZULA (גרפיט וזהב). נשמר מה שעובד באמת: ייבוא קבצים מקומיים, תצוגה מקדימה, נגן play/pause, ציר זמן עם קליפים לפי סוג וזום. כפתורים בלי פעולה (פתח, ייצוא, ביטול/חזרה, שדות מאפיינים, כלים מהירים, הסוכן) יוצגו מנוטרלים ומסומנים "בפיתוח – שלב 10", כמו שהכללים שלך דורשים. בתפריט העורך יסומן "מוקדם" במקום "בפיתוח".
2. **Jobs API** של B → `GET/POST /api/jobs` ב-`backend/zula`, על טבלת `jobs` שכבר קיימת, עם טוקן ובדיקות. זה הבסיס לתור העבודות של שלב 4.
3. **הגדרת מתקין Windows (NSIS)** של B → `app/package.json` עם electron-builder. ההגדרה נכנסת עכשיו, הבנייה בשלב 9.
4. **מסמך הארכיטקטורה** של B → התוכן הרלוונטי נכנס ל-`docs/ZULA_ARCHITECTURE.md`.
5. **`.gitignore` מאוחד:** האיחוד של שתי הגרסאות (`out/`, `.env.*`, `ZULA_DATA/`, `data/`, `*.egg-info/`, `release/`, `legacy/**/node_modules`).

**שלב 4 – בדיקות:** pytest (15 בדיקות + חדשות ל-jobs), `tsc`, build, הפעלת האפליקציה האמיתית, ובדיקה שה-UI מציג נתונים אמיתיים. עדכון README ומפת הדרכים.

**שלב 5 – GitHub (רק אחרי אישור נפרד):** push של הענף `phase1-audit` ופתיחת Pull Request ל-`main`. בלי force-push ובלי לגעת ב-main ישירות.

## החלטות שלך
1. לאשר את התוכנית כמו שהיא?
2. התיקיות `node_modules` של B ו-C (216MB + 105MB) הן תלויות שאפשר להוריד מחדש, והן שמורות בגיבוי. להשאיר אותן בתיקייה, או למחוק אותן מתיקיית העבודה? ברירת המחדל: להשאיר.
3. לעשות push ל-GitHub בסוף, או להשאיר הכול מקומי?
