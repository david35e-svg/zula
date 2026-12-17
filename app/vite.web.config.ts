// Renderer only, in a normal browser - for UI checks without Electron. Talks to the same local core.
// Dev-only: injects the local core token so the page can authenticate. Never used for the app build.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const tokenFile = join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'ZULA', 'token')
const token = existsSync(tokenFile) ? readFileSync(tokenFile, 'utf-8').trim() : ''

export default defineConfig({
  root: resolve(__dirname, 'src/renderer'),
  plugins: [react(), tailwindcss()],
  define: { 'import.meta.env.VITE_ZULA_TOKEN': JSON.stringify(token) },
  server: { port: 5199, strictPort: true, host: '127.0.0.1' }
})
