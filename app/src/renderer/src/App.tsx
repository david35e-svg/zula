import { AnimatePresence, motion } from 'framer-motion'
import { Languages } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from './i18n'
import { useComfy, useSystem } from './live'
import { ALL_NAV, NAV, type Route } from './nav'
import { Dot } from './ui'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import Comfy from './pages/Comfy'
import SettingsPage from './pages/Settings'
import InDevelopment from './pages/InDevelopment'
import VideoEditor from './pages/VideoEditor'
import Generate from './pages/Generate'

export default function App() {
  const { t, lang, setLang } = useI18n()
  const [route, setRoute] = useState<Route>('dashboard')
  const system = useSystem()
  const comfy = useComfy()
  const current = ALL_NAV.find((n) => n.id === route)!

  const page = (() => {
    switch (route) {
      case 'dashboard':
        return <Dashboard system={system} comfy={comfy.status} go={setRoute} />
      case 'projects':
        return <Projects />
      case 'comfy':
        return <Comfy status={comfy.status} refresh={comfy.refresh} />
      case 'settings':
        return <SettingsPage />
      case 'editor':
        return <VideoEditor />
      case 'visual':
        return <Generate comfy={comfy.status} />
      default:
        return <InDevelopment item={current} />
    }
  })()

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <aside className="flex w-[252px] shrink-0 flex-col border-e hairline bg-ink-900">
        <div className="px-6 pt-7 pb-6">
          <div className="font-display text-[30px] leading-none font-bold tracking-[0.28em] text-gold-400">ZULA</div>
          <div className="mt-2 text-[11px] tracking-[0.08em] text-ink-400">{t('tagline')}</div>
        </div>
        <div className="gold-rule mx-6 opacity-40" />
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {NAV.map((g) => (
            <div key={g.group} className="mb-4">
              <div className="px-3 pb-1.5 text-[10.5px] font-medium tracking-[0.16em] text-ink-500 uppercase">{t(g.group)}</div>
              {g.items.map((item) => {
                const active = item.id === route
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    onClick={() => setRoute(item.id)}
                    aria-label={t(item.label)}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start text-[13.5px] transition-colors duration-150 ${
                      active ? 'text-gold-300' : item.ready ? 'text-ink-200 hover:bg-ink-800 hover:text-ink-100' : 'text-ink-400 hover:bg-ink-800/60'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-lg border border-gold-700/50 bg-gold-500/[0.07]"
                        transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      />
                    )}
                    <Icon className="relative size-[17px] shrink-0" strokeWidth={1.6} />
                    <span className="relative flex-1 truncate">{t(item.label)}</span>
                    {!item.ready && <span className="relative rounded px-1.5 py-px text-[9.5px] text-ink-500 ring-1 ring-ink-700">{t('status.dev')}</span>}
                    {item.early && <span className="relative rounded px-1.5 py-px text-[9.5px] text-gold-500 ring-1 ring-gold-700/60">{t('status.early')}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="border-t hairline px-5 py-3 text-[11px] text-ink-500 tabular">v0.1.0 · Phase 2</div>
      </aside>

      {/* Workspace */}
      <div className="zula-backdrop flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-end gap-5 border-b hairline px-6 text-xs text-ink-300">
          <span className="flex items-center gap-2">
            <Dot ok={system.online} />
            {system.online === false ? t('core.offline') : t('core.online')}
          </span>
          <span className="flex items-center gap-2">
            <Dot ok={comfy.status ? comfy.status.online : null} />
            {comfy.status?.online ? t('comfy.online') : t('comfy.offline')}
          </span>
          <button
            onClick={() => setLang(lang === 'he' ? 'en' : 'he')}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-ink-200 hover:bg-ink-800"
            title={t('set.lang')}
          >
            <Languages className="size-3.5" strokeWidth={1.7} />
            {lang === 'he' ? 'English' : 'עברית'}
          </button>
        </div>
        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="mx-auto max-w-[1320px] px-10 py-9"
            >
              {page}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
