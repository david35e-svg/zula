import { app, BrowserWindow, ipcMain, net, protocol, shell } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, normalize, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const CORE_URL = 'http://127.0.0.1:8765'
let core: ChildProcess | null = null // only set when this app started the core

// The built renderer is served from app://zula (a fixed origin the core allow-lists) instead of file://,
// whose "null" origin any sandboxed web page can also claim.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

/** Same rule as backend/zula/config.py:token_path() – per-user profile, owner-only ACL. */
function readToken(): string {
  const p = join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'ZULA', 'token')
  return existsSync(p) ? readFileSync(p, 'utf-8').trim() : ''
}

function backendDir(): string {
  // dev: C:\ZULA\app -> C:\ZULA\backend ; packaged builds will ship the core under resources/
  // installed builds (before the core is bundled in phase 9): the `zula` CLI records where the core lives
  let recorded = ''
  try {
    recorded = readFileSync(join(process.env.LOCALAPPDATA ?? '', 'ZULA', 'backend_path'), 'utf-8').trim()
  } catch {
    /* not recorded yet */
  }
  const candidates = [
    resolve(app.getAppPath(), '..', 'backend'),
    join(process.resourcesPath ?? '', 'backend'),
    ...(process.env.ZULA_BACKEND_DIR ? [process.env.ZULA_BACKEND_DIR] : []),
    ...(recorded ? [recorded] : [])
  ]
  return candidates.find((d) => existsSync(join(d, '.venv', 'Scripts', 'python.exe'))) ?? candidates[0]
}

async function coreAlive(): Promise<boolean> {
  try {
    const r = await fetch(`${CORE_URL}/api/health`, {
      headers: { 'X-Zula-Token': readToken() },
      signal: AbortSignal.timeout(1500)
    })
    return r.ok
  } catch {
    return false
  }
}

async function ensureCore(): Promise<void> {
  if (await coreAlive()) return
  const dir = backendDir()
  const py = join(dir, '.venv', 'Scripts', 'python.exe')
  if (!existsSync(py)) {
    console.error(`[zula] core python not found at ${py}`)
    return
  }
  core = spawn(py, ['-m', 'uvicorn', 'zula.main:app', '--host', '127.0.0.1', '--port', '8765', '--log-level', 'warning'], {
    cwd: dir,
    windowsHide: true,
    stdio: 'ignore'
  })
  core.on('exit', (code) => {
    console.log(`[zula] core exited with ${code}`)
    core = null
  })
  for (let i = 0; i < 60; i++) {
    if (await coreAlive()) return
    await new Promise((r) => setTimeout(r, 250))
  }
}

function serveRenderer(): void {
  const root = join(__dirname, '../renderer')
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url)
    const file = normalize(join(root, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)))
    if (!file.startsWith(root + sep)) return new Response('forbidden', { status: 403 })
    return net.fetch(pathToFileURL(file).toString())
  })
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#0b0b0d',
    title: 'ZULA',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  win.once('ready-to-show', () => win.show())
  // external links open in the system browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadURL('app://zula/index.html')
}

// The renderer gets the token only through this channel (preload → window.zula.token).
ipcMain.on('zula:token', (e) => {
  e.returnValue = readToken()
})

app.whenReady().then(async () => {
  serveRenderer()
  await ensureCore()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (core && !core.killed) core.kill()
})
