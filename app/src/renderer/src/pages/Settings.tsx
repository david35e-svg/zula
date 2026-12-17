import { Check, DatabaseBackup } from 'lucide-react'
import { useState } from 'react'
import { api, type Settings } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../live'
import { Button, inputCls, Label, PageHeader, Panel } from '../ui'

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n()
  const settings = useLoad(api.settings)
  const health = useLoad(api.health)
  const tools = useLoad(api.tools)
  const [draft, setDraft] = useState<Partial<Settings>>({})
  const [saved, setSaved] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [backup, setBackup] = useState<string | null>(null)

  const s = { ...settings.data, ...draft } as Settings
  const save = async () => {
    try {
      await api.saveSettings(draft)
      setDraft({})
      setErr(null)
      setSaved(true)
      setTimeout(() => setSaved(false), 1800)
      settings.reload()
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  if (settings.error) return <Panel className="text-sm text-ink-300">{t('err.offline')}</Panel>
  if (!settings.data) return null

  return (
    <div className="max-w-3xl">
      <PageHeader title={t('set.title')} />
      <div className="space-y-4">
        <Panel>
          <Label>{t('set.lang')}</Label>
          <div className="mt-3 inline-flex rounded-lg border hairline p-1">
            {(['he', 'en'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-md px-4 py-1.5 text-sm transition-colors ${lang === l ? 'bg-gold-500 text-ink-950' : 'text-ink-300 hover:text-ink-100'}`}
              >
                {l === 'he' ? 'עברית' : 'English'}
              </button>
            ))}
          </div>
        </Panel>

        <Panel delay={0.04}>
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs text-ink-300">{t('set.comfyUrl')}</span>
              <input dir="ltr" className={inputCls} value={s.comfy_url} onChange={(e) => setDraft({ ...draft, comfy_url: e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-ink-300">{t('set.comfyPath')}</span>
              <input dir="ltr" className={inputCls} value={s.comfy_path} onChange={(e) => setDraft({ ...draft, comfy_path: e.target.value })} />
            </label>
            {err && <div className="text-sm text-bad">{err}</div>}
            <div className="flex items-center gap-3">
              <Button variant="gold" onClick={save} disabled={!Object.keys(draft).length}>
                {t('proj.save')}
              </Button>
              {saved && (
                <span className="flex items-center gap-1 text-sm text-ok">
                  <Check className="size-4" /> {t('set.saved')}
                </span>
              )}
            </div>
          </div>
        </Panel>

        <Panel delay={0.08}>
          <Label>{t('set.home')}</Label>
          <div className="mt-2 font-mono text-sm text-ink-100" dir="ltr">{health.data?.home}</div>
          <div className="mt-4 flex items-center gap-3">
            <Button
              onClick={() =>
                api
                  .backup()
                  .then((r) => setBackup(r.path))
                  .catch((e) => setErr(e.message))
              }
            >
              <DatabaseBackup className="size-4" /> {t('set.backup')}
            </Button>
            {backup && (
              <span className="truncate text-xs text-ok">
                {t('set.backupDone')}
                <span dir="ltr">{backup}</span>
              </span>
            )}
          </div>
        </Panel>

        <Panel delay={0.12}>
          <Label>{t('set.tools')}</Label>
          <div className="mt-3 space-y-1.5 text-sm" dir="ltr">
            {tools.data &&
              Object.entries(tools.data).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <span className="text-ink-300">{k}</span>
                  <span className={`truncate font-mono text-xs ${v ? 'text-ink-200' : 'text-bad'}`}>{v ?? t('set.missing')}</span>
                </div>
              ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
