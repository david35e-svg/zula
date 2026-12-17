export const CORE = 'http://127.0.0.1:8765'

declare global {
  interface Window {
    zula?: { isDesktop: boolean; token: string; platform: string }
  }
}

/** Electron passes the token through preload; the browser dev server injects it from the local token file. */
export const TOKEN: string = window.zula?.token || (import.meta.env.VITE_ZULA_TOKEN as string | undefined) || ''
export const wsUrl = (path: string) => `${CORE.replace('http', 'ws')}${path}?token=${encodeURIComponent(TOKEN)}`

export type Gpu = {
  index: number
  name: string
  vram_total_mb: number | null
  vram_used_mb: number | null
  vram_free_mb: number | null
  utilization: number | null
  temperature: number | null
  driver: string
}
export type SystemSnap = {
  os: string
  cpu: { name: string; cores: number; threads: number; percent: number }
  ram: { total_gb: number; used_gb: number; percent: number }
  gpus: Gpu[]
  disks: { mount: string; total_gb: number; free_gb: number; percent: number }[]
  profile: 'cloud' | 'local_lite' | 'local_balanced' | 'local_cinema'
}
export type ComfyStatus = {
  online: boolean
  url: string
  version?: string
  python?: string
  pytorch?: string
  queue_running?: number
  queue_pending?: number
  error?: string
}
export type ProjectType = 'film' | 'presentation' | 'podcast' | 'radio' | 'restoration' | 'music' | 'other'
export type Project = {
  id: string
  name: string
  type: ProjectType
  description: string
  archived: boolean
  created_at: string
  updated_at: string
  asset_count: number
}
export type Settings = { language: 'he' | 'en'; comfy_url: string; comfy_path: string }

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(CORE + path, {
      method,
      headers: { 'X-Zula-Token': TOKEN, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new ApiError(0, 'core-offline')
  }
  if (!r.ok) {
    let msg = r.statusText
    try {
      const j = await r.json()
      msg = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail)
    } catch {
      /* keep statusText */
    }
    throw new ApiError(r.status, msg)
  }
  return r.json() as Promise<T>
}

export const api = {
  health: () => req<{ ok: boolean; version: string; home: string }>('GET', '/api/health'),
  system: () => req<SystemSnap>('GET', '/api/system'),
  settings: () => req<Settings>('GET', '/api/settings'),
  saveSettings: (s: Partial<Settings>) => req<Settings>('PATCH', '/api/settings', s),
  projects: () => req<Project[]>('GET', '/api/projects'),
  createProject: (p: { name: string; type: ProjectType; description: string }) => req<Project>('POST', '/api/projects', p),
  updateProject: (id: string, p: Partial<Pick<Project, 'name' | 'type' | 'description' | 'archived'>>) =>
    req<Project>('PATCH', `/api/projects/${id}`, p),
  deleteProject: (id: string) => req<{ deleted: string }>('DELETE', `/api/projects/${id}`),
  comfyStatus: () => req<ComfyStatus>('GET', '/api/comfy/status'),
  comfyModels: () => req<Record<string, string[]>>('GET', '/api/comfy/models'),
  tools: () => req<Record<string, string | null>>('GET', '/api/tools'),
  backup: () => req<{ path: string; bytes: number }>('POST', '/api/backup')
}
