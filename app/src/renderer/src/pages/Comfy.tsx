import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type ComfyStatus } from '../api'
import { useI18n } from '../i18n'
import { Button, Dot, Label, PageHeader, Panel } from '../ui'

export default function Comfy({ status, refresh }: { status: ComfyStatus | null; refresh: () => void }) {
  const { t } = useI18n()
  const [models, setModels] = useState<Record<string, string[]> | null>(null)
  const [loading, setLoading] = useState(false)

  const load = () => {
    refresh()
    setLoading(true)
    api.comfyModels().then(setModels).catch(() => setModels(null)).finally(() => setLoading(false))
  }
  useEffect(load, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHeader
        title={t('comfy.title')}
        sub={t('comfy.sub')}
        actions={
          <Button onClick={load} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} /> {t('comfy.refresh')}
          </Button>
        }
      />
      <div className="grid grid-cols-12 gap-4">
        <Panel className="col-span-12 lg:col-span-4">
          <div className="flex items-center gap-2.5">
            <Dot ok={status ? status.online : null} />
            <span className="text-sm">{status?.online ? t('comfy.online') : t('comfy.offline')}</span>
          </div>
          <div className="mt-4 space-y-2 text-sm" dir="ltr">
            <Row k="URL" v={status?.url} />
            {status?.online && (
              <>
                <Row k={t('comfy.version')} v={status.version} />
                <Row k="Python" v={status.python} />
                <Row k="PyTorch" v={status.pytorch} />
              </>
            )}
          </div>
          {status && !status.online && <p className="mt-4 text-sm leading-relaxed text-ink-300">{t('comfy.offlineHelp')}</p>}
          <p className="mt-5 border-t hairline pt-4 text-xs leading-relaxed text-ink-400">{t('comfy.next')}</p>
        </Panel>
        <Panel className="col-span-12 lg:col-span-8" delay={0.05}>
          <Label>{t('comfy.models')}</Label>
          <div className="mt-4 space-y-5">
            {models &&
              Object.entries(models)
                .filter(([, files]) => files.length)
                .map(([folder, files]) => (
                  <div key={folder}>
                    <div className="mb-1.5 flex items-center gap-2 text-xs text-gold-400" dir="ltr">
                      {folder} <span className="text-ink-500">({files.length})</span>
                    </div>
                    <ul className="space-y-1" dir="ltr">
                      {files.map((f) => (
                        <li key={f} className="truncate rounded-md bg-ink-850 px-3 py-1.5 font-mono text-[12.5px] text-ink-200">
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            {!models && !loading && <p className="text-sm text-ink-400">{t('comfy.offlineHelp')}</p>}
          </div>
        </Panel>
      </div>
    </div>
  )
}

function Row({ k, v }: { k: string; v?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-ink-400">{k}</span>
      <span className="truncate text-ink-100 tabular">{v ?? '–'}</span>
    </div>
  )
}
