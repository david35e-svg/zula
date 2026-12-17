const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");
const http = require("node:http");
let backendProcess = null;
let mainWindow = null;
const isDev = !app.isPackaged;
const projectRoot = path.resolve(__dirname, "..");
function startBackend() {
  const python = process.env.ZULA_PYTHON_PATH || (process.platform === "win32" ? "python" : "python3");
  const args = ["-m", "uvicorn", "backend.app:app", "--host", "127.0.0.1", "--port", "8765"];
  backendProcess = spawn(python, args, { cwd: projectRoot, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  backendProcess.stdout.on("data", data => console.log("[ZULA backend]", data.toString()));
  backendProcess.stderr.on("data", data => console.error("[ZULA backend]", data.toString()));
  backendProcess.on("error", error => console.error("[ZULA backend start failed]", error.message));
}
function stopBackend() {
  if (backendProcess && !backendProcess.killed) backendProcess.kill();
  backendProcess = null;
}
function backendHealth() {
  return new Promise(resolve => {
    const req = http.get("http://127.0.0.1:8765/api/health", res => {
      let body = "";
      res.on("data", chunk => body += chunk);
      res.on("end", () => { try { resolve(JSON.parse(body)); } catch { resolve({ status: "unavailable" }); } });
    });
    req.on("error", () => resolve({ status: "starting" }));
    req.setTimeout(1200, () => { req.destroy(); resolve({ status: "starting" }); });
  });
}
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1500, height: 940, minWidth: 980, minHeight: 650,
    backgroundColor: "#101114",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  if (isDev) mainWindow.loadURL("http://127.0.0.1:5173");
  else mainWindow.loadFile(path.join(projectRoot, "dist", "index.html"));
}
ipcMain.handle("zula:backend-health", backendHealth);
app.whenReady().then(() => { startBackend(); createWindow(); app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); }); });
app.on("before-quit", stopBackend);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
