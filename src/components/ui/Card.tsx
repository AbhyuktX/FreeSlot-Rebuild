import type { HTMLAttributes, ReactNode } from 'react'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg'
  interactive?: boolean
  children: ReactNode
}

const padClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
}

export function Card({
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.03)] ${padClasses[padding]} ${
        interactive ? 'transition-all duration-150 hover:border-slate-300 hover:shadow-[0_4px_18px_rgba(15,23,42,0.07)]' : ''
      } ${className}`}
    >
      {children}
    </div>
  )
}

export interface BadgeProps {
  children: ReactNode
  tone?: 'neutral' | 'navy' | 'free' | 'busy' | 'warning' | 'info' | 'danger'
  dot?: boolean
  className?: string
}

const toneClasses: Record<NonNullable<BadgeProps['tone']>, { wrap: string; dot: string }> = {
  neutral: { wrap: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-500' },
  navy: { wrap: 'bg-navy-50 text-navy-800 border-navy-100', dot: 'bg-navy-700' },
  free: { wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  busy: { wrap: 'bg-orange-50 text-orange-800 border-orange-200', dot: 'bg-orange-500' },
  warning: { wrap: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  info: { wrap: 'bg-sky-50 text-sky-800 border-sky-200', dot: 'bg-sky-500' },
  danger: { wrap: 'bg-rose-50 text-rose-800 border-rose-200', dot: 'bg-rose-500' },
}

export function Badge({ children, tone = 'neutral', dot = false, className = '' }: BadgeProps) {
  const styles = toneClasses[tone]
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles.wrap} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} />}
      {children}
    </span>
  )
}
