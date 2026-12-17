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
export type Settings = { language: 'he' | 'en'; comfy_url: string; comfy_path: string; comfy_autostart: boolean }

type L = { he: string; en: string }
export type GenTemplate = {
  id: string
  kind: 'image' | 'video'
  title: L
  description: L
  estimate: L
  models: { folder: string; name: string }[]
  missing: { folder: string; name: string }[] | null
  ready: boolean | null
  defaults: Record<string, number | string>
  limits: Record<string, [number, number]>
  needs_image: boolean
}
export type Job = {
  id: string
  title: string
  category: string
  status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled'
  progress: number
  engine: string
  project_id: string | null
  error: string
  template: string | null
  params: Record<string, number | string> | null
  assets: string[]
  created_at: string
  finished_at: string | null
}
export type Asset = {
  id: string
  project_id: string | null
  kind: 'image' | 'video' | 'audio' | 'doc'
  source: string
  name: string
  bytes: number | null
  template: string | null
  params: Record<string, number | string> | null
  job_id: string | null
  favorite: boolean
  created_at: string
}

/** Fetches an asset with the token header and returns an object URL (media elements cannot send headers). */
export async function assetUrl(id: string): Promise<string> {
  const r = await fetch(`${CORE}/api/assets/${id}/file`, { headers: { 'X-Zula-Token': TOKEN } })
  if (!r.ok) throw new ApiError(r.status, r.statusText)
  return URL.createObjectURL(await r.blob())
}

export async function uploadAsset(file: File, projectId?: string): Promise<Asset> {
  const fd = new FormData()
  fd.append('file', file)
  if (projectId) fd.append('project_id', projectId)
  let r: Response
  try {
    r = await fetch(`${CORE}/api/assets/upload`, { method: 'POST', headers: { 'X-Zula-Token': TOKEN }, body: fd })
  } catch {
    throw new ApiError(0, 'core-offline')
  }
  if (!r.ok) throw new ApiError(r.status, (await r.json().catch(() => ({ detail: r.statusText }))).detail)
  return r.json()
}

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
  templates: () => req<GenTemplate[]>('GET', '/api/comfy/templates'),
  generate: (b: { template: string; project_id?: string; input_asset_id?: string; params: Record<string, unknown> }) =>
    req<Job>('POST', '/api/generate', b),
  jobs: (projectId?: string) => req<Job[]>('GET', `/api/jobs?limit=50${projectId ? `&project_id=${projectId}` : ''}`),
  cancelJob: (id: string) => req<Job>('POST', `/api/jobs/${id}/cancel`),
  assets: (q: { project_id?: string; source?: string } = {}) =>
    req<Asset[]>('GET', `/api/assets?${new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][])}`),
  comfyStart: () => req<{ started: boolean; reason?: string }>('POST', '/api/comfy/start'),
  comfyStop: () => req<{ stopped: boolean; reason?: string }>('POST', '/api/comfy/stop'),
  backup: () => req<{ path: string; bytes: number }>('POST', '/api/backup')
}
