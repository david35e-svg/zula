const { app, BrowserWindow } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

let core;
function startCore() {
  const root = path.resolve(__dirname, '../../..');
  const backend = path.join(root, 'backend');
  const localPython = process.platform === 'win32'
    ? path.join(root, '.venv', 'Scripts', 'python.exe')
    : path.join(root, '.venv', 'bin', 'python');
  const python = process.env.ZULA_PYTHON || (fs.existsSync(localPython) ? localPython : 'python');
  core = spawn(python, ['-m', 'uvicorn', 'zula.main:app', '--host', '127.0.0.1', '--port', process.env.ZULA_PORT || '8765'], {
    cwd: backend, windowsHide: true, stdio: 'ignore', env: { ...process.env, PYTHONPATH: backend + (process.env.PYTHONPATH ? path.delimiter + process.env.PYTHONPATH : '') }
  });
  core.on('error', (err) => console.error('ZULA core failed to start:', err.message));
}
function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 920, minWidth: 1024, minHeight: 680, backgroundColor: '#101418', title: 'ZULA Studio', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  if (!app.isPackaged) win.loadURL('http://127.0.0.1:5173');
  else win.loadFile(path.resolve(__dirname, '../dist/index.html'));
}
app.whenReady().then(() => { startCore(); createWindow(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); }); });
app.on('before-quit', () => { if (core && !core.killed) core.kill(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
