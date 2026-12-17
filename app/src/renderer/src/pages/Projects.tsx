import { AnimatePresence, motion } from 'framer-motion'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api, ApiError, type Project, type ProjectType } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../live'
import { Button, inputCls, PageHeader, Panel } from '../ui'

const TYPES: ProjectType[] = ['film', 'presentation', 'podcast', 'radio', 'restoration', 'music', 'other']

export default function Projects() {
  const { t, lang } = useI18n()
  const list = useLoad(api.projects)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fail = (e: unknown) => setError(e instanceof ApiError && e.status === 0 ? t('err.offline') : String((e as Error).message))

  const remove = async (p: Project) => {
    if (!window.confirm(`${p.name}\n\n${t('proj.confirmDelete')}`)) return
    try {
      await api.deleteProject(p.id)
      list.reload()
    } catch (e) {
      fail(e)
    }
  }

  return (
    <div>
      <PageHeader
        title={t('proj.title')}
        sub={t('proj.sub')}
        actions={
          !creating && (
            <Button variant="gold" onClick={() => setCreating(true)}>
              <Plus className="size-4" /> {t('proj.new')}
            </Button>
          )
        }
      />
      {error && <div className="mb-4 rounded-lg border border-bad/30 bg-bad/10 px-4 py-2 text-sm text-bad">{error}</div>}

      <AnimatePresence>
        {creating && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <ProjectForm
              submitLabel={t('proj.create')}
              onCancel={() => setCreating(false)}
              onSubmit={async (v) => {
                try {
                  await api.createProject(v)
                  setCreating(false)
                  setError(null)
                  list.reload()
                } catch (e) {
                  fail(e)
                }
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {list.error && <Panel className="text-sm text-ink-300">{t('err.offline')}</Panel>}
      {list.data?.length === 0 && !creating && <Panel className="text-sm text-ink-300">{t('proj.empty')}</Panel>}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {list.data?.map((p, i) =>
          editing === p.id ? (
            <ProjectForm
              key={p.id}
              initial={p}
              submitLabel={t('proj.save')}
              onCancel={() => setEditing(null)}
              onSubmit={async (v) => {
                try {
                  await api.updateProject(p.id, v)
                  setEditing(null)
                  list.reload()
                } catch (e) {
                  fail(e)
                }
              }}
            />
          ) : (
            <Panel key={p.id} delay={i * 0.03} className="group">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-gold-500/10 px-2 py-0.5 text-[11px] text-gold-300">{t(`type.${p.type}`)}</span>
                    <span className="text-[11px] text-ink-500 tabular" dir="ltr">#{p.id}</span>
                  </div>
                  <h3 className="mt-2.5 truncate font-display text-xl">{p.name}</h3>
                  {p.description && <p className="mt-1 line-clamp-2 text-sm text-ink-300">{p.description}</p>}
                  <div className="mt-3 text-xs text-ink-500">
                    {t('proj.updated')} {new Date(p.updated_at).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB')} · {p.asset_count} {t('proj.assets')}
                  </div>
                </div>
                <div className="flex gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                  <button onClick={() => setEditing(p.id)} className="rounded-md p-2 text-ink-300 hover:bg-ink-800 hover:text-ink-100" title={t('proj.rename')}>
                    <Pencil className="size-4" strokeWidth={1.6} />
                  </button>
                  <button onClick={() => remove(p)} className="rounded-md p-2 text-ink-300 hover:bg-bad/10 hover:text-bad" title={t('proj.delete')}>
                    <Trash2 className="size-4" strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            </Panel>
          )
        )}
      </div>
    </div>
  )
}

type FormValues = { name: string; type: ProjectType; description: string }

function ProjectForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel
}: {
  initial?: FormValues
  submitLabel: string
  onSubmit: (v: FormValues) => Promise<void>
  onCancel: () => void
}) {
  const { t } = useI18n()
  const [v, setV] = useState<FormValues>(initial ?? { name: '', type: 'film', description: '' })
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!v.name.trim()) return
    setBusy(true)
    await onSubmit({ ...v, name: v.name.trim() })
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="mb-4 rounded-2xl border border-gold-700/40 bg-ink-900 p-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_200px]">
        <label className="block">
          <span className="mb-1.5 block text-xs text-ink-300">{t('proj.name')}</span>
          <input autoFocus className={inputCls} value={v.name} maxLength={200} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs text-ink-300">{t('proj.type')}</span>
          <select className={inputCls} value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as ProjectType })}>
            {TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {t(`type.${ty}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block md:col-span-2">
          <span className="mb-1.5 block text-xs text-ink-300">{t('proj.desc')}</span>
          <textarea className={`${inputCls} min-h-20 resize-y`} value={v.description} maxLength={5000} onChange={(e) => setV({ ...v, description: e.target.value })} />
        </label>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit" variant="gold" disabled={busy || !v.name.trim()}>
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>{t('proj.cancel')}</Button>
      </div>
    </form>
  )
}
