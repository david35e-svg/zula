const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("zulaDesktop", Object.freeze({
  isDesktop: true,
  getBackendHealth: () => ipcRenderer.invoke("zula:backend-health")
}));
