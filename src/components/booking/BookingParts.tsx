import {
  ChefHat,
  Clock,
  Droplets,
  HeartHandshake,
  Home,
  Shirt,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { BOOKING_STATUS_META } from '../../domain/constants'
import { formatRelativeCountdown } from '../../domain/time'
import type { BookingStatus, LanguageCode, ServiceCategory } from '../../domain/types'

export function ServiceIcon({
  icon,
  className = 'h-5 w-5',
}: {
  icon: ServiceCategory['icon']
  className?: string
}) {
  switch (icon) {
    case 'sparkles':
      return <Sparkles className={className} />
    case 'chef-hat':
      return <ChefHat className={className} />
    case 'shirt':
      return <Shirt className={className} />
    case 'droplets':
      return <Droplets className={className} />
    case 'home':
      return <Home className={className} />
    case 'heart-handshake':
      return <HeartHandshake className={className} />
    case 'wrench':
      return <Wrench className={className} />
  }
}

export function BookingStatusBadge({
  status,
  language = 'en',
  className = '',
}: {
  status: BookingStatus
  language?: LanguageCode
  className?: string
}) {
  const meta = BOOKING_STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.badgeClasses} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${meta.dotClass}`} />
      {language === 'hi' ? meta.labelHi : meta.label}
    </span>
  )
}

export function CountdownTimer({
  expiresAt,
  label = 'Expires in',
  className = '',
}: {
  expiresAt: number
  label?: string
  className?: string
}) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const remainingMs = Math.max(0, expiresAt - nowMs)
  const urgent = remainingMs < 3 * 60_000
  const expired = remainingMs <= 0

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full border ${
        expired
          ? 'bg-slate-100 text-slate-600 border-slate-200'
          : urgent
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : 'bg-amber-50 text-amber-800 border-amber-200'
      } ${className}`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>
        {expired ? 'Expired' : `${label} ${formatRelativeCountdown(expiresAt, nowMs)}`}
      </span>
    </span>
  )
}
