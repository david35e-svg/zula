import { useI18n } from '../i18n'
import type { NavItem } from '../nav'
import { Panel } from '../ui'

export default function InDevelopment({ item }: { item: NavItem }) {
  const { t } = useI18n()
  const Icon = item.icon
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Panel className="max-w-lg text-center">
        <Icon className="mx-auto size-10 text-gold-600" strokeWidth={1.2} />
        <h1 className="mt-4 font-display text-[30px]">{t(item.label)}</h1>
        <div className="mx-auto mt-3 inline-block rounded-full px-3 py-1 text-xs text-ink-400 ring-1 ring-ink-700">
          {t('status.dev')} · {t('dev.phase')} {item.phase}
        </div>
        <p className="mt-5 text-sm leading-relaxed text-ink-300">
          <span className="block font-medium text-ink-200">{t('dev.title')}</span>
          {t('dev.body')}
        </p>
      </Panel>
    </div>
  )
}
