// Ported from the ChatGPT prototype (legacy/chatgpt-prototype/src/App.tsx) into the ZULA design system.
// Real today: local import, filtering, preview (video/image/audio), transport, timeline lanes with zoom.
// Shown disabled until phase 10: export, cutting, extra tracks, clip properties, AI tools.
import { AudioLines, Film, Image as ImageIcon, Music2, Pause, Play, Scissors, Square, Type, UploadCloud, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { Button, Label, PageHeader, Panel } from '../ui'

type Kind = 'video' | 'image' | 'audio'
type Media = { id: string; file: File; url: string; kind: Kind; duration?: number }
type Filter = 'all' | Kind

const fmt = (s: number) => {
  if (!isFinite(s)) s = 0
  const m = Math.floor(s / 60)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
const kindOf = (f: File): Kind | null =>
  f.type.startsWith('video/') ? 'video' : f.type.startsWith('image/') ? 'image' : f.type.startsWith('audio/') ? 'audio' : null

function probeDuration(m: Media): Promise<number | undefined> {
  if (m.kind === 'image') return Promise.resolve(5) // stills default to 5 s on the timeline
  return new Promise((resolve) => {
    const el: HTMLMediaElement = document.createElement(m.kind === 'video' ? 'video' : 'audio')
    el.preload = 'metadata'
    el.onloadedmetadata = () => resolve(el.duration)
    el.onerror = () => resolve(undefined)
    el.src = m.url
  })
}

export default function VideoEditor() {
  const { t } = useI18n()
  const [media, setMedia] = useState<Media[]>([])
  const [selected, setSelected] = useState<string>('')
  const [filter, setFilter] = useState<Filter>('all')
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [zoom, setZoom] = useState(1)
  const player = useRef<HTMLVideoElement & HTMLAudioElement>(null)
  const urls = useRef<string[]>([])

  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), [])

  const chosen = media.find((m) => m.id === selected) ?? media[0]
  const shown = useMemo(() => media.filter((m) => filter === 'all' || m.kind === filter), [media, filter])

  const addFiles = async (list: FileList | null) => {
    if (!list) return
    const next: Media[] = []
    for (const file of Array.from(list)) {
      const kind = kindOf(file)
      if (!kind) continue
      const url = URL.createObjectURL(file)
      urls.current.push(url)
      next.push({ id: crypto.randomUUID(), file, url, kind })
    }
    if (!next.length) return
    setMedia((old) => [...old, ...next])
    setSelected((s) => s || next[0].id)
    const durations = await Promise.all(next.map(probeDuration))
    setMedia((old) => old.map((m) => { const i = next.findIndex((n) => n.id === m.id); return i >= 0 ? { ...m, duration: durations[i] } : m }))
  }

  const select = (m: Media) => {
    setSelected(m.id)
    setPlaying(false)
    setTime(0)
  }
  const toggle = () => {
    const p = player.current
    if (!p) return
    if (p.paused) void p.play()
    else p.pause()
  }
  const stop = () => {
    const p = player.current
    if (!p) return
    p.pause()
    p.currentTime = 0
  }
  const skip = (s: number) => {
    const p = player.current
    if (p) p.currentTime = Math.max(0, Math.min(p.duration || 0, p.currentTime + s))
  }

  const lanes: { key: string; label: string; icon: typeof Film; items: Media[]; color: string }[] = [
    { key: 'v', label: t('ed.trackVideo'), icon: Film, items: media.filter((m) => m.kind === 'video'), color: 'bg-[#3d5468] text-[#e3edf6]' },
    { key: 'i', label: t('ed.trackImages'), icon: ImageIcon, items: media.filter((m) => m.kind === 'image'), color: 'bg-gold-700/70 text-gold-300' },
    { key: 't', label: t('ed.trackTitles'), icon: Type, items: [], color: '' },
    { key: 'a', label: t('ed.trackAudio'), icon: AudioLines, items: media.filter((m) => m.kind === 'audio'), color: 'bg-[#3b6152] text-[#e0f1e7]' }
  ]
  const pxPerSec = 14 * zoom
  const totalSec = Math.max(60, ...lanes.map((l) => l.items.reduce((s, m) => s + (m.duration ?? 5), 0)))

  return (
    <div>
      <PageHeader
        title={t('nav.editor')}
        sub={t('ed.sub')}
        actions={
          <>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-gold-500 px-3.5 py-2 text-sm font-semibold text-ink-950 transition-colors hover:bg-gold-400">
              <UploadCloud className="size-4" /> {t('ed.import')}
              <input type="file" accept="video/*,image/*,audio/*" multiple className="hidden" onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
            </label>
            <span title={t('ed.phase10')}><Button disabled>{t('ed.export')}</Button></span>
          </>
        }
      />

      <div className="grid grid-cols-12 gap-4">
        {/* Media library */}
        <Panel className="col-span-12 lg:col-span-3">
          <div className="flex items-center justify-between">
            <Label>{t('ed.library')}</Label>
            <span className="text-xs text-ink-500 tabular">{media.length}</span>
          </div>
          <div className="mt-3 flex gap-1 rounded-lg bg-ink-850 p-1 text-xs">
            {(['all', 'video', 'image', 'audio'] as Filter[]).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`flex-1 rounded-md py-1 transition-colors ${filter === f ? 'bg-ink-700 text-gold-300' : 'text-ink-400 hover:text-ink-200'}`}>
                {t(`ed.f.${f}`)}
              </button>
            ))}
          </div>
          <div className="mt-3 grid max-h-[380px] grid-cols-2 gap-2 overflow-y-auto">
            {shown.map((m) => (
              <button key={m.id} onClick={() => select(m)} className={`overflow-hidden rounded-lg border p-1 text-start transition-colors ${chosen?.id === m.id ? 'border-gold-600' : 'hairline hover:border-ink-500'}`}>
                {m.kind === 'image' ? <img src={m.url} className="h-16 w-full rounded object-cover" /> : m.kind === 'video' ? <video src={m.url} className="h-16 w-full rounded bg-ink-950 object-cover" /> : <div className="grid h-16 place-items-center rounded bg-ink-850 text-gold-600"><Music2 className="size-5" /></div>}
                <div className="mt-1 truncate text-[11px] text-ink-200" dir="ltr">{m.file.name}</div>
                <div className="text-[10px] text-ink-500 tabular" dir="ltr">{(m.file.size / 1048576).toFixed(1)} MB{m.duration && m.kind !== 'image' ? ` · ${fmt(m.duration)}` : ''}</div>
              </button>
            ))}
            {!media.length && <p className="col-span-2 py-10 text-center text-xs leading-relaxed text-ink-400">{t('ed.empty')}</p>}
          </div>
          <p className="mt-3 border-t hairline pt-3 text-[11px] leading-relaxed text-ink-500">{t('ed.sessionOnly')}</p>
        </Panel>

        {/* Preview */}
        <Panel className="col-span-12 lg:col-span-6" delay={0.04}>
          <Label>{t('ed.preview')}</Label>
          <div className="mt-3 grid aspect-video place-items-center overflow-hidden rounded-xl border hairline bg-ink-950">
            {chosen?.kind === 'video' || chosen?.kind === 'audio' ? (
              chosen.kind === 'video' ? (
                <video key={chosen.id} ref={player} src={chosen.url} className="max-h-full max-w-full" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />
              ) : (
                <div className="flex flex-col items-center gap-3 text-gold-600">
                  <Music2 className="size-10" strokeWidth={1.3} />
                  <span className="text-xs text-ink-300" dir="ltr">{chosen.file.name}</span>
                  <audio key={chosen.id} ref={player} src={chosen.url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />
                </div>
              )
            ) : chosen?.kind === 'image' ? (
              <img src={chosen.url} className="max-h-full max-w-full object-contain" />
            ) : (
              <div className="flex flex-col items-center gap-2 text-ink-500">
                <Film className="size-10" strokeWidth={1.2} />
                <span className="text-xs">{t('ed.pick')}</span>
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="font-mono text-xs text-ink-300" dir="ltr">
              {fmt(time)} / {fmt(chosen && chosen.kind !== 'image' ? chosen.duration ?? 0 : 0)}
            </span>
            <div className="flex items-center gap-2" dir="ltr">
              <button onClick={stop} disabled={!chosen || chosen.kind === 'image'} className="rounded-md p-2 text-ink-300 hover:bg-ink-800 disabled:opacity-30" aria-label={t('ed.stop')}><Square className="size-3.5" /></button>
              <button onClick={toggle} disabled={!chosen || chosen.kind === 'image'} className="grid size-9 place-items-center rounded-full bg-gold-500 text-ink-950 hover:bg-gold-400 disabled:opacity-30" aria-label={playing ? t('ed.pause') : t('ed.play')}>
                {playing ? <Pause className="size-4" /> : <Play className="size-4 translate-x-px" />}
              </button>
              <button onClick={() => skip(5)} disabled={!chosen || chosen.kind === 'image'} className="rounded-md px-2 py-1.5 text-xs text-ink-300 hover:bg-ink-800 disabled:opacity-30">+5s</button>
            </div>
            <span className="text-[11px] text-ink-500">{t('ed.localPreview')}</span>
          </div>
        </Panel>

        {/* Not yet built: properties + AI */}
        <Panel className="col-span-12 lg:col-span-3" delay={0.08}>
          <Label>{t('ed.properties')}</Label>
          <div className="mt-3 grid grid-cols-2 gap-2 opacity-50">
            {(['X', 'Y', t('ed.scale'), t('ed.rotate')] as string[]).map((k) => (
              <label key={k} className="text-[11px] text-ink-400">
                {k}
                <input disabled className="mt-1 w-full rounded-md border hairline bg-ink-850 px-2 py-1.5 text-xs" />
              </label>
            ))}
          </div>
          <div className="mt-5 border-t hairline pt-4">
            <Label>{t('ed.ai')}</Label>
            <ul className="mt-2 space-y-1.5 text-xs text-ink-400">
              {(['ed.ai.enhance', 'ed.ai.slideshow', 'ed.ai.subs', 'ed.ai.highlights', 'ed.ai.color'] as const).map((k) => (
                <li key={k} className="rounded-md border hairline px-2.5 py-1.5 opacity-60">{t(k)}</li>
              ))}
            </ul>
          </div>
          <p className="mt-4 rounded-md bg-ink-850 px-3 py-2 text-[11px] leading-relaxed text-ink-400">{t('ed.phase10')}</p>
        </Panel>

        {/* Timeline */}
        <Panel className="col-span-12" delay={0.12}>
          <div className="flex items-center justify-between">
            <Label>{t('ed.timeline')}</Label>
            <div className="flex items-center gap-1">
              <span title={t('ed.phase10')}><Button disabled><Scissors className="size-3.5" /> {t('ed.cut')}</Button></span>
              <button onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.2).toFixed(1)))} className="rounded-md p-2 text-ink-300 hover:bg-ink-800" aria-label={t('ed.zoomOut')}><ZoomOut className="size-4" /></button>
              <span className="w-12 text-center text-xs text-ink-400 tabular">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(4, +(z + 0.2).toFixed(1)))} className="rounded-md p-2 text-ink-300 hover:bg-ink-800" aria-label={t('ed.zoomIn')}><ZoomIn className="size-4" /></button>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto" dir="ltr">
            <div style={{ width: 140 + totalSec * pxPerSec }}>
              <div className="flex border-b hairline pb-1">
                <div className="w-[140px] shrink-0" />
                <div className="relative h-4 flex-1">
                  {Array.from({ length: Math.ceil(totalSec / 10) + 1 }, (_, i) => (
                    <span key={i} className="absolute font-mono text-[10px] text-ink-500" style={{ left: i * 10 * pxPerSec }}>{fmt(i * 10)}</span>
                  ))}
                </div>
              </div>
              {lanes.map((lane) => (
                <div key={lane.key} className="flex min-h-11 items-center border-b hairline">
                  <div className="flex w-[140px] shrink-0 items-center gap-2 px-2 text-xs text-ink-300" dir="auto">
                    <lane.icon className="size-3.5 text-ink-500" /> {lane.label}
                  </div>
                  <div className="flex flex-1 gap-0.5 py-1.5">
                    {lane.items.map((m) => (
                      <button key={m.id} onClick={() => select(m)} title={m.file.name} style={{ width: Math.max(36, (m.duration ?? 5) * pxPerSec) }}
                        className={`h-8 shrink-0 truncate rounded-md px-2 text-start text-[11px] ${lane.color} ${chosen?.id === m.id ? 'ring-1 ring-gold-400' : ''}`}>
                        {m.file.name}
                      </button>
                    ))}
                    {!lane.items.length && <span className="px-2 text-[11px] text-ink-600" dir="auto">{lane.key === 't' ? t('ed.titlesLater') : t('ed.laneEmpty')}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
