import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

export function Panel({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`rounded-2xl border hairline bg-ink-900/80 p-5 shadow-[0_1px_0_rgb(255_255_255/0.03)_inset] ${className}`}
    >
      {children}
    </motion.section>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="text-[11px] font-medium tracking-[0.14em] text-ink-400 uppercase">{children}</div>
}

export function Meter({ value, tone = 'gold' }: { value: number; tone?: 'gold' | 'warn' | 'bad' }) {
  const v = Math.max(0, Math.min(100, value))
  const color = tone === 'bad' ? 'bg-bad' : tone === 'warn' ? 'bg-warn' : 'bg-gold-500'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
      <motion.div
        className={`h-full rounded-full ${color}`}
        initial={false}
        animate={{ width: `${v}%` }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      />
    </div>
  )
}

export const toneFor = (pct: number) => (pct >= 90 ? 'bad' : pct >= 75 ? 'warn' : 'gold') as 'gold' | 'warn' | 'bad'

export function Dot({ ok }: { ok: boolean | null }) {
  const c = ok === null ? 'bg-ink-500' : ok ? 'bg-ok' : 'bg-bad'
  return (
    <span className="relative inline-flex size-2">
      {ok && <span className={`absolute inset-0 animate-ping rounded-full ${c} opacity-40`} />}
      <span className={`relative inline-flex size-2 rounded-full ${c}`} />
    </span>
  )
}

export function Button({
  children,
  onClick,
  variant = 'ghost',
  type = 'button',
  disabled
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'gold' | 'ghost' | 'danger'
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  const styles = {
    gold: 'bg-gold-500 text-ink-950 hover:bg-gold-400 font-semibold',
    ghost: 'border hairline text-ink-200 hover:bg-ink-800 hover:text-ink-100',
    danger: 'border border-bad/30 text-bad hover:bg-bad/10'
  }[variant]
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm transition-colors duration-150 active:scale-[0.98] disabled:opacity-40 ${styles}`}
    >
      {children}
    </button>
  )
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex items-end justify-between gap-6">
      <div>
        <h1 className="font-display text-[34px] leading-tight font-medium text-ink-100">{title}</h1>
        {sub && <p className="mt-1.5 max-w-2xl text-sm text-ink-300">{sub}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  )
}

export const inputCls =
  'w-full rounded-lg border hairline bg-ink-850 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 focus:border-gold-600 focus:outline-none'
