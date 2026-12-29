import { motion } from 'motion/react'
import { Check, Loader2, Lock, Pause, ShieldAlert } from 'lucide-react'
import type { AvailabilityStatus } from '../../domain/types'
import { useI18n } from '../../i18n/I18nContext'

interface FreeBusyToggleProps {
  availability: AvailabilityStatus
  isVerified: boolean
  hasActiveBooking: boolean
  isUpdating: boolean
  onToggle: (next: AvailabilityStatus) => void
}

/**
 * Signature FreeSlot FREE / BUSY Availability Control.
 * - Large, readable, touch-friendly for domestic helpers on basic smartphones.
 * - Smooth transform/opacity animation + subtle pulse ring when FREE.
 * - Never shows optimistic success before backend confirmation (displays spinner while saving).
 */
export function FreeBusyToggle({
  availability,
  isVerified,
  hasActiveBooking,
  isUpdating,
  onToggle,
}: FreeBusyToggleProps) {
  const { t } = useI18n()
  const isFree = availability === 'free'
  const lockedBusy = !isFree && (hasActiveBooking || !isVerified)
  const target: AvailabilityStatus = isFree ? 'busy' : 'free'

  const handlePress = () => {
    if (isUpdating || lockedBusy) return
    onToggle(target)
  }

  return (
    <motion.div
      animate={{
        backgroundColor: isFree ? '#ecfdf5' : '#fff7ed',
        borderColor: isFree ? '#86efac' : '#fdba74',
      }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative rounded-3xl border-2 p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.05)] overflow-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        {/* Status Indicator + Large Clear Label */}
        <div className="flex items-center gap-4">
          <div className="relative flex items-center justify-center h-16 w-16 shrink-0">
            {isFree && !isUpdating && (
              <motion.span
                aria-hidden="true"
                initial={{ opacity: 0.55, scale: 0.85 }}
                animate={{ opacity: 0, scale: 1.55 }}
                transition={{ duration: 1.9, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full bg-emerald-400"
              />
            )}
            <motion.div
              animate={{
                backgroundColor: isFree ? '#16a34a' : '#c2410c',
                scale: isUpdating ? 0.94 : 1,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              className="relative z-10 h-14 w-14 rounded-full flex items-center justify-center text-white shadow-md"
            >
              {isUpdating ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : isFree ? (
                <Check className="h-8 w-8 stroke-[2.75]" />
              ) : lockedBusy && hasActiveBooking ? (
                <Lock className="h-7 w-7" />
              ) : (
                <Pause className="h-7 w-7 stroke-[2.5]" />
              )}
            </motion.div>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {t('helperAvailabilityHeading')}
            </p>
            <div className="flex items-center gap-2.5 mt-0.5">
              <span
                className={`text-3xl sm:text-4xl font-extrabold tracking-tight leading-none ${
                  isFree ? 'text-emerald-800' : 'text-orange-900'
                }`}
              >
                {isFree ? t('free') : t('busy')}
              </span>
            </div>
            <p
              className={`text-sm font-medium mt-1.5 leading-snug ${
                isFree ? 'text-emerald-900/80' : 'text-orange-900/80'
              }`}
            >
              {isUpdating ? t('updating') : isFree ? t('freeDesc') : t('busyDesc')}
            </p>
          </div>
        </div>

        {/* Big Touch-Friendly Switch Button */}
        <motion.button
          type="button"
          whileTap={!isUpdating && !lockedBusy ? { scale: 0.96 } : undefined}
          onClick={handlePress}
          disabled={isUpdating || lockedBusy}
          aria-pressed={isFree}
          aria-label={isFree ? t('switchToBusy') : t('switchToFree')}
          className={`relative shrink-0 w-full sm:w-auto min-w-[200px] h-14 px-5 rounded-2xl flex items-center justify-between gap-3 font-bold text-base shadow-sm transition-colors duration-200 disabled:opacity-70 ${
            isFree
              ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
              : lockedBusy
                ? 'bg-orange-200/80 text-orange-950 border border-orange-300'
                : 'bg-orange-700 hover:bg-orange-800 text-white'
          }`}
        >
          <span className="truncate">
            {isUpdating ? t('updating') : isFree ? t('switchToBusy') : t('switchToFree')}
          </span>
          {/* Pill track */}
          <span
            className={`relative w-11 h-6 rounded-full p-0.5 shrink-0 transition-colors ${
              isFree ? 'bg-emerald-400/50' : 'bg-black/20'
            }`}
          >
            <motion.span
              layout
              transition={{ type: 'spring', stiffness: 450, damping: 32 }}
              className={`block h-5 w-5 rounded-full bg-white shadow-sm ${
                isFree ? 'ml-auto' : 'ml-0'
              }`}
            />
          </span>
        </motion.button>
      </div>

      {/* Explicit honest reason when locked */}
      {hasActiveBooking && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/85 border border-orange-200 px-3.5 py-2.5 text-sm font-medium text-orange-900">
          <Lock className="h-4 w-4 shrink-0 text-orange-700" />
          <span>{t('availabilityLocked')}</span>
        </div>
      )}
      {!isVerified && !hasActiveBooking && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/85 border border-amber-200 px-3.5 py-2.5 text-sm font-medium text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{t('verificationPendingNotice')}</span>
        </div>
      )}
    </motion.div>
  )
}
