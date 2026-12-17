// Visual Lab – phase 4: real generation through the user's ComfyUI (templates → queue → results in the project).
import { AlertTriangle, Check, Film, Image as ImageIcon, Loader2, Play, Sparkles, Square, UploadCloud, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, api, assetUrl, uploadAsset, type Asset, type ComfyStatus, type GenTemplate, type Job, type Project } from '../api'
import { useI18n } from '../i18n'
import { Button, Dot, Label, Meter, PageHeader, Panel, inputCls } from '../ui'

const SIZES = {
  image: [[1024, 1024], [1216, 832], [832, 1216]],
  video: [[832, 480], [480, 832], [1280, 704], [704, 1280]]
} as const

export default function Generate({ comfy }: { comfy: ComfyStatus | null }) {
  const { t, lang } = useI18n()
  const [templates, setTemplates] = useState<GenTemplate[] | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [sel, setSel] = useState('sdxl_image')
  const [prompt, setPrompt] = useState('')
  const [negative, setNegative] = useState<string | null>(null)
  const [size, setSize] = useState(0)
  const [frames, setFrames] = useState(49)
  const [steps, setSteps] = useState<number | null>(null)
  const [seed, setSeed] = useState('')
  const [projectId, setProjectId] = useState('')
  const [input, setInput] = useState<Asset | null>(null)
  const [inputPreview, setInputPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [jobs, setJobs] = useState<Job[]>([])
  const [results, setResults] = useState<Asset[]>([])
  const [open, setOpen] = useState<Asset | null>(null)

  const tpl = templates?.find((x) => x.id === sel)
  const kind = tpl?.kind ?? 'image'
  const active = jobs.some((j) => j.status === 'queued' || j.status === 'running')

  const loadTemplates = () => api.templates().then(setTemplates).catch(() => setTemplates([]))
  useEffect(() => {
    loadTemplates()
    api.projects().then(setProjects).catch(() => {})
  }, [comfy?.online]) // eslint-disable-line react-hooks/exhaustive-deps

  // queue + results polling: fast while something runs
  const lastDone = useRef('')
  useEffect(() => {
    let stop = false
    const tick = async () => {
      try {
        const js = (await api.jobs()).filter((j) => j.engine === 'comfy')
        if (stop) return
        setJobs(js)
        const doneKey = js.filter((j) => j.status === 'done').map((j) => j.id).join()
        if (doneKey !== lastDone.current) {
          lastDone.current = doneKey
          setResults(await api.assets({ source: 'comfy' }))
        }
      } catch {
        /* core offline: keep last state */
      }
    }
    tick()
    const id = setInterval(tick, active ? 1500 : 5000)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [active])

  useEffect(() => {
    setSize(0)
    setSteps(null)
    setNegative(null)
  }, [sel])

  const pickImage = async (f: File | undefined) => {
    if (!f) return
    setErr('')
    try {
      const a = await uploadAsset(f, projectId || undefined)
      setInput(a)
      if (inputPreview) URL.revokeObjectURL(inputPreview)
      setInputPreview(URL.createObjectURL(f))
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e))
    }
  }

  const submit = async () => {
    if (!tpl) return
    setBusy(true)
    setErr('')
    const [w, h] = SIZES[kind][size]
    try {
      await api.generate({
        template: tpl.id,
        project_id: projectId || undefined,
        input_asset_id: tpl.needs_image ? input?.id : undefined,
        params: {
          prompt,
          negative: negative ?? undefined,
          width: w,
          height: h,
          steps: steps ?? undefined,
          frames: kind === 'video' ? frames : undefined,
          seed: seed.trim() ? Number(seed) : undefined
        }
      })
      setJobs((await api.jobs()).filter((j) => j.engine === 'comfy'))
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setErr(t('gen.missingModels'))
      else if (e instanceof ApiError && e.status === 0) setErr(t('err.offline'))
      else setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const canSubmit = !!tpl && tpl.ready !== false && prompt.trim().length > 0 && (!tpl.needs_image || !!input) && !busy
  const stepLimits = tpl?.limits.steps ?? [1, 60]
  const frameLimits = tpl?.limits.frames ?? [9, 121]
  const seconds = useMemo(() => ((frames - 1) / (sel.includes('14b') ? 16 : 24)).toFixed(1), [frames, sel])

  return (
    <div>
      <PageHeader title={t('nav.visual')} sub={t('gen.sub')} />
      {comfy && !comfy.online && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-warn/30 bg-warn/5 px-4 py-3 text-sm text-ink-200">
          <AlertTriangle className="size-4 shrink-0 text-warn" />
          <span className="flex-1">{t('gen.comfyOffline')}</span>
          <Button onClick={() => api.comfyStart().catch((e) => setErr(String(e.message ?? e)))}>
            <Play className="size-3.5" /> {t('comfy.start')}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-4">
        {/* templates */}
        <Panel className="col-span-12 lg:col-span-4">
          <Label>{t('gen.templates')}</Label>
          <div className="mt-3 space-y-2">
            {templates?.map((x) => (
              <button
                key={x.id}
                onClick={() => setSel(x.id)}
                className={`w-full rounded-xl border p-3 text-start transition-colors ${sel === x.id ? 'border-gold-600 bg-ink-850' : 'hairline hover:border-ink-500'}`}
              >
                <div className="flex items-center gap-2">
                  {x.kind === 'video' ? <Film className="size-4 text-gold-500" /> : <ImageIcon className="size-4 text-gold-500" />}
                  <span className="flex-1 text-sm text-ink-100">{x.title[lang]}</span>
                  <Dot ok={x.ready} />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-400">{x.description[lang]}</p>
                {x.ready === false && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-warn" dir="ltr">
                    {t('gen.missing')}: {x.missing?.map((m) => m.name).join(', ')}
                  </p>
                )}
              </button>
            ))}
            {!templates && <Loader2 className="mx-auto size-5 animate-spin text-ink-500" />}
          </div>
        </Panel>

        {/* form */}
        <Panel className="col-span-12 lg:col-span-8" delay={0.04}>
          <Label>{t('gen.prompt')}</Label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            dir="auto"
            placeholder={t('gen.promptHint')}
            className={`${inputCls} mt-2 resize-y`}
          />
          <details className="mt-2 text-xs text-ink-400">
            <summary className="cursor-pointer select-none">{t('gen.negative')}</summary>
            <textarea
              value={negative ?? String(tpl?.defaults.negative ?? '')}
              onChange={(e) => setNegative(e.target.value)}
              rows={2}
              dir="ltr"
              className={`${inputCls} mt-2 resize-y text-xs`}
            />
          </details>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <label className="text-xs text-ink-400">
              {t('gen.size')}
              <select value={size} onChange={(e) => setSize(+e.target.value)} className={`${inputCls} mt-1`} dir="ltr">
                {SIZES[kind].map(([w, h], i) => (
                  <option key={i} value={i}>{`${w}×${h}`}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-ink-400">
              {t('gen.steps')}
              <input type="number" min={stepLimits[0]} max={stepLimits[1]} value={steps ?? Number(tpl?.defaults.steps ?? 20)}
                onChange={(e) => setSteps(+e.target.value)} className={`${inputCls} mt-1`} dir="ltr" />
            </label>
            {kind === 'video' && (
              <label className="text-xs text-ink-400">
                {t('gen.frames')} <span className="text-ink-500">({seconds}s)</span>
                <input type="range" min={frameLimits[0]} max={frameLimits[1]} step={4} value={frames}
                  onChange={(e) => setFrames(+e.target.value)} className="mt-3 w-full accent-[var(--color-gold-500)]" />
              </label>
            )}
            <label className="text-xs text-ink-400">
              {t('gen.seed')}
              <input value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, ''))} placeholder={t('gen.random')}
                className={`${inputCls} mt-1`} dir="ltr" />
            </label>
            <label className="col-span-2 text-xs text-ink-400">
              {t('gen.project')}
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`${inputCls} mt-1`}>
                <option value="">{t('gen.inbox')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
          </div>

          {tpl?.needs_image && (
            <div className="mt-4 flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border hairline px-3.5 py-2 text-sm text-ink-200 hover:bg-ink-800">
                <UploadCloud className="size-4" /> {t('gen.startImage')}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {inputPreview && <img src={inputPreview} className="h-14 rounded-md border hairline object-cover" />}
              {input && <span className="truncate text-xs text-ink-400" dir="ltr">{input.name}</span>}
            </div>
          )}

          <div className="mt-5 flex items-center gap-3 border-t hairline pt-4">
            <Button variant="gold" onClick={submit} disabled={!canSubmit}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {t('gen.go')}
            </Button>
            <span className="text-xs text-ink-500">{tpl ? `${t('gen.estimate')}: ${tpl.estimate[lang]}` : ''}</span>
            {err && <span className="text-xs text-bad">{err}</span>}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-500">{t('gen.localNote')}</p>
        </Panel>

        {/* queue */}
        <Panel className="col-span-12 lg:col-span-4" delay={0.08}>
          <Label>{t('gen.queue')}</Label>
          <ul className="mt-3 space-y-2.5">
            {jobs.slice(0, 12).map((j) => (
              <li key={j.id} className="rounded-lg border hairline px-3 py-2.5">
                <div className="flex items-center gap-2 text-xs">
                  <StatusIcon s={j.status} />
                  <span className="flex-1 truncate text-ink-200" dir="auto">{j.title}</span>
                  {(j.status === 'queued' || j.status === 'running') && (
                    <button onClick={() => api.cancelJob(j.id).catch(() => {})} className="rounded p-1 text-ink-400 hover:bg-ink-800 hover:text-bad"
                      aria-label={t('gen.cancel')}>
                      <Square className="size-3" />
                    </button>
                  )}
                </div>
                {j.status === 'running' && (
                  <div className="mt-2">
                    <Meter value={j.progress * 100} />
                    <div className="mt-1 text-[11px] text-ink-500 tabular">
                      {j.progress < 0.03 ? t('gen.loadingModels') : `${Math.round(j.progress * 100)}%`}
                    </div>
                  </div>
                )}
                {j.status === 'queued' && j.error && <div className="mt-1 text-[11px] text-warn">{t('gen.waitingComfy')}</div>}
                {j.status === 'failed' && <div className="mt-1 line-clamp-3 text-[11px] text-bad" dir="ltr">{j.error}</div>}
              </li>
            ))}
            {!jobs.length && <p className="py-6 text-center text-xs text-ink-500">{t('gen.queueEmpty')}</p>}
          </ul>
        </Panel>

        {/* results */}
        <Panel className="col-span-12 lg:col-span-8" delay={0.12}>
          <Label>{t('gen.results')}</Label>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
            {results.slice(0, 24).map((a) => (
              <Thumb key={a.id} a={a} onOpen={() => setOpen(a)} />
            ))}
            {!results.length && <p className="col-span-3 py-10 text-center text-xs text-ink-500">{t('gen.noResults')}</p>}
          </div>
        </Panel>
      </div>

      {open && <Viewer a={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function StatusIcon({ s }: { s: Job['status'] }) {
  if (s === 'running') return <Loader2 className="size-3.5 animate-spin text-gold-400" />
  if (s === 'done') return <Check className="size-3.5 text-ok" />
  if (s === 'failed') return <AlertTriangle className="size-3.5 text-bad" />
  if (s === 'cancelled') return <X className="size-3.5 text-ink-500" />
  return <span className="size-3.5 rounded-full border border-ink-500" />
}

function useAssetUrl(id: string) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let u = ''
    assetUrl(id).then((x) => setUrl((u = x))).catch(() => {})
    return () => {
      if (u) URL.revokeObjectURL(u)
    }
  }, [id])
  return url
}

function Thumb({ a, onOpen }: { a: Asset; onOpen: () => void }) {
  const url = useAssetUrl(a.id)
  return (
    <button onClick={onOpen} className="group overflow-hidden rounded-xl border hairline text-start hover:border-gold-600">
      <div className="aspect-video bg-ink-950">
        {url && a.kind === 'image' && <img src={url} className="size-full object-cover" />}
        {url && a.kind === 'video' && <video src={url} muted loop autoPlay playsInline className="size-full object-cover" />}
      </div>
      <div className="truncate px-2 py-1.5 text-[11px] text-ink-400" dir="ltr">
        {a.template} · seed {String(a.params?.seed ?? '–')}
      </div>
    </button>
  )
}

function Viewer({ a, onClose }: { a: Asset; onClose: () => void }) {
  const url = useAssetUrl(a.id)
  const { t } = useI18n()
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-8" onClick={onClose}>
      <div className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        {url && a.kind === 'image' && <img src={url} className="max-h-[80vh] rounded-xl" />}
        {url && a.kind === 'video' && <video src={url} controls autoPlay loop className="max-h-[80vh] rounded-xl" />}
        <div className="mt-3 flex items-start justify-between gap-4 text-xs text-ink-300">
          <p className="max-w-3xl leading-relaxed" dir="auto">{String(a.params?.prompt ?? '')}</p>
          <span className="shrink-0 text-ink-500" dir="ltr">{a.name}</span>
        </div>
        <button onClick={onClose} className="mt-3 text-xs text-ink-400 hover:text-ink-100">{t('gen.close')}</button>
      </div>
    </div>
  )
}
