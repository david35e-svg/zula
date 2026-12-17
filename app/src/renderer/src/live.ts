import { useCallback, useEffect, useRef, useState } from 'react'
import { api, wsUrl, type ComfyStatus, type SystemSnap } from './api'

/** Live hardware snapshot over the core WebSocket; reconnects automatically. */
export function useSystem() {
  const [snap, setSnap] = useState<SystemSnap | null>(null)
  const [online, setOnline] = useState<boolean | null>(null)
  useEffect(() => {
    let ws: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout>
    let closed = false
    const connect = () => {
      ws = new WebSocket(wsUrl('/ws'))
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.type === 'system') {
          setSnap(m.data)
          setOnline(true)
        }
      }
      ws.onclose = () => {
        setOnline(false)
        if (!closed) timer = setTimeout(connect, 2000)
      }
    }
    connect()
    return () => {
      closed = true
      clearTimeout(timer)
      ws?.close()
    }
  }, [])
  return { snap, online }
}

/** Polls ComfyUI status through the core every `ms`. */
export function useComfy(ms = 5000) {
  const [status, setStatus] = useState<ComfyStatus | null>(null)
  const refresh = useCallback(() => api.comfyStatus().then(setStatus).catch(() => setStatus(null)), [])
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, ms)
    return () => clearInterval(id)
  }, [ms, refresh])
  return { status, refresh }
}

/** Generic loader with error + reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(true)
  const fnRef = useRef(fn)
  fnRef.current = fn
  const reload = useCallback(() => {
    setLoading(true)
    return fnRef
      .current()
      .then((d) => {
        setData(d)
        setError(null)
      })
      .catch(setError)
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { data, error, loading, reload, setData }
}
