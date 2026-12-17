import { ArrowUpLeft, ArrowUpRight, HardDrive, MemoryStick, Cpu as CpuIcon, MonitorCog, Layers } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type ComfyStatus, type SystemSnap } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../live'
import type { Route } from '../nav'
import { Label, Meter, Panel, toneFor } from '../ui'

type Props = { system: { snap: SystemSnap | null; online: boolean | null }; comfy: ComfyStatus | null; go: (r: Route) => void }

export default function Dashboard({ system, comfy, go }: Props) {
  const { t, lang } = useI18n()
  const snap = system.snap
  const gpu = snap?.gpus[0]
  const projects = useLoad(api.projects)
  const [models, setModels] = useState<Record<string, string[]> | null>(null)

  useEffect(() => {
    if (comfy?.online && !models) api.comfyModels().then(setModels).catch(() => {})
  }, [comfy?.online, models])

  const h = new Date().getHours()
  const greeting = h < 12 ? t('dash.morning') : h < 17 ? t('dash.noon') : t('dash.welcome')
  const vramPct = gpu?.vram_total_mb ? ((gpu.vram_used_mb ?? 0) / gpu.vram_total_mb) * 100 : 0
  const Arrow = lang === 'he' ? ArrowUpLeft : ArrowUpRight
  const modelCount = models ? Object.values(models).reduce((n, l) => n + l.length, 0) : null

  if (system.online === false && !snap) {
    return <Panel className="text-sm text-ink-300">{t('err.offline')}</Panel>
  }

  return (
    <div>
      <header className="mb-8">
        <h1 className="font-display text-[38px] leading-tight font-medium">{greeting}</h1>
        <p className="mt-1.5 text-sm text-ink-300">{t('dash.sub')}</p>
      </header>

      <div className="grid grid-cols-12 gap-4">
        {/* GPU – the hero card */}
        <Panel className="col-span-12 xl:col-span-7">
          <div className="flex items-start justify-between">
            <div>
              <Label>{t('dash.gpu')}</Label>
              <div className="mt-2 font-display text-[26px] leading-tight">{gpu?.name ?? t('dash.nogpu')}</div>
              {gpu && <div className="mt-1 text-xs text-ink-400 tabular">driver {gpu.driver}</div>}
            </div>
            <MonitorCog className="size-6 text-gold-600" strokeWidth={1.4} />
          </div>
          {gpu && (
            <div className="mt-6 grid grid-cols-3 gap-6">
              <div className="col-span-3 sm:col-span-1">
                <div className="flex items-baseline justify-between text-xs text-ink-300">
                  <span>{t('dash.vram')}</span>
                  <span className="tabular text-ink-100" dir="ltr">
                    {((gpu.vram_used_mb ?? 0) / 1024).toFixed(1)} / {((gpu.vram_total_mb ?? 0) / 1024).toFixed(0)} GB
                  </span>
                </div>
                <div className="mt-2">
                  <Meter value={vramPct} tone={toneFor(vramPct)} />
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between text-xs text-ink-300">
                  <span>{t('dash.util')}</span>
                  <span className="tabular text-ink-100" dir="ltr">{Math.round(gpu.utilization ?? 0)}%</span>
                </div>
                <div className="mt-2">
                  <Meter value={gpu.utilization ?? 0} tone={toneFor(gpu.utilization ?? 0)} />
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between text-xs text-ink-300">
                  <span>{t('dash.temp')}</span>
                  <span className="tabular text-ink-100" dir="ltr">{gpu.temperature != null ? Math.round(gpu.temperature) : '–'}°C</span>
                </div>
                <div className="mt-2">
                  <Meter value={gpu.temperature ?? 0} tone={(gpu.temperature ?? 0) >= 83 ? 'bad' : (gpu.temperature ?? 0) >= 75 ? 'warn' : 'gold'} />
                </div>
              </div>
            </div>
          )}
        </Panel>

        {/* Profile */}
        <Panel className="col-span-12 xl:col-span-5" delay={0.04}>
          <Label>{t('dash.profile')}</Label>
          <div className="mt-2 font-display text-[26px] text-gold-300">{snap ? t(`profile.${snap.profile}`) : '–'}</div>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{snap ? t(`profile.hint.${snap.profile}`) : ''}</p>
        </Panel>

        {/* CPU / RAM */}
        <Panel className="col-span-12 md:col-span-6 xl:col-span-4" delay={0.08}>
          <div className="flex items-center justify-between">
            <Label>{t('dash.cpu')}</Label>
            <CpuIcon className="size-4 text-ink-500" strokeWidth={1.5} />
          </div>
          <div className="mt-2 truncate text-sm text-ink-100" title={snap?.cpu.name}>{snap?.cpu.name ?? '–'}</div>
          <div className="mt-1 text-xs text-ink-400 tabular">{snap ? `${snap.cpu.cores}C / ${snap.cpu.threads}T` : ''}</div>
          <div className="mt-4 flex items-baseline justify-between text-xs text-ink-300">
            <span>{t('dash.util')}</span>
            <span className="tabular text-ink-100">{snap?.cpu.percent.toFixed(0) ?? 0}%</span>
          </div>
          <div className="mt-2">
            <Meter value={snap?.cpu.percent ?? 0} tone={toneFor(snap?.cpu.percent ?? 0)} />
          </div>
        </Panel>
        <Panel className="col-span-12 md:col-span-6 xl:col-span-4" delay={0.1}>
          <div className="flex items-center justify-between">
            <Label>{t('dash.ram')}</Label>
            <MemoryStick className="size-4 text-ink-500" strokeWidth={1.5} />
          </div>
          <div className="mt-2 font-display text-[26px] tabular" dir="ltr" style={{ textAlign: lang === 'he' ? 'right' : 'left' }}>
            {snap?.ram.used_gb ?? '–'} <span className="text-base text-ink-400">/ {snap?.ram.total_gb ?? '–'} GB</span>
          </div>
          <div className="mt-4">
            <Meter value={snap?.ram.percent ?? 0} tone={toneFor(snap?.ram.percent ?? 0)} />
          </div>
        </Panel>

        {/* Storage */}
        <Panel className="col-span-12 xl:col-span-4" delay={0.12}>
          <div className="flex items-center justify-between">
            <Label>{t('dash.disks')}</Label>
            <HardDrive className="size-4 text-ink-500" strokeWidth={1.5} />
          </div>
          <div className="mt-3 space-y-3">
            {snap?.disks.map((d) => (
              <div key={d.mount}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-ink-200" dir="ltr">{d.mount}</span>
                  <span className="tabular text-ink-400">
                    <span dir="ltr">{Math.round(d.free_gb)} GB</span> {t('dash.free')}
                  </span>
                </div>
                <div className="mt-1.5">
                  <Meter value={d.percent} tone={toneFor(d.percent)} />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* AI engine */}
        <Panel className="col-span-12 xl:col-span-5" delay={0.14}>
          <div className="flex items-center justify-between">
            <Label>{t('dash.engine')}</Label>
            <button onClick={() => go('comfy')} className="flex items-center gap-1 text-xs text-gold-400 hover:text-gold-300">
              ComfyUI <Arrow className="size-3.5" />
            </button>
          </div>
          {comfy?.online ? (
            <>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-display text-[26px]">ComfyUI</span>
                <span className="text-sm text-ink-400 tabular" dir="ltr">v{comfy.version}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <Stat label={`${t('dash.queue')} · ${t('dash.running')}`} value={comfy.queue_running ?? 0} />
                <Stat label={`${t('dash.queue')} · ${t('dash.pending')}`} value={comfy.queue_pending ?? 0} />
                <Stat label={t('dash.models')} value={modelCount ?? '…'} />
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-ink-300">{t('comfy.offlineHelp')}</p>
          )}
        </Panel>

        {/* Recent projects */}
        <Panel className="col-span-12 xl:col-span-7" delay={0.16}>
          <div className="flex items-center justify-between">
            <Label>{t('dash.recent')}</Label>
            <button onClick={() => go('projects')} className="flex items-center gap-1 text-xs text-gold-400 hover:text-gold-300">
              {t('dash.all')} <Arrow className="size-3.5" />
            </button>
          </div>
          <div className="mt-3 divide-y divide-white/[0.05]">
            {projects.data?.length === 0 && <p className="py-3 text-sm text-ink-400">{t('dash.noProjects')}</p>}
            {projects.data?.slice(0, 5).map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-2.5">
                <Layers className="size-4 text-gold-600" strokeWidth={1.5} />
                <span className="flex-1 truncate text-sm">{p.name}</span>
                <span className="text-xs text-ink-400">{t(`type.${p.type}`)}</span>
                <span className="w-24 text-end text-xs text-ink-500 tabular">{new Date(p.updated_at).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB')}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-ink-850 px-2 py-3">
      <div className="font-display text-2xl tabular text-ink-100">{value}</div>
      <div className="mt-0.5 text-[11px] text-ink-400">{label}</div>
    </div>
  )
}
