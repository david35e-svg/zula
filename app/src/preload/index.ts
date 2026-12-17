import { contextBridge, ipcRenderer } from 'electron'

// Deliberately minimal: the renderer talks to the ZULA core over HTTP/WS only.
// The token authenticates this window to the local core; other websites cannot obtain it.
contextBridge.exposeInMainWorld('zula', {
  isDesktop: true,
  token: ipcRenderer.sendSync('zula:token') as string,
  platform: process.platform,
  versions: { electron: process.versions.electron, chrome: process.versions.chrome }
})
