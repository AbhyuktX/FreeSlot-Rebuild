import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Phone,
  User,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { BookingStatusBadge } from '../../components/booking/BookingParts'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { formatDateLabel, formatTime } from '../../domain/time'
import { useI18n } from '../../i18n/I18nContext'
import { backend } from '../../services/backend'
import { useHelperSnapshot } from './HelperLayout'

export function HelperActiveWorkPage() {
  const { society, activeBooking, services } = useHelperSnapshot()
  const { session } = useAuth()
  const { t, language } = useI18n()
  const { showToast } = useToast()
  const [submitting, setSubmitting] = useState(false)

  const getLocalizedServiceName = (serviceId: string, fallback: string) => {
    const found = services.find((s) => s.id === serviceId)
    if (!found) return fallback
    return language === 'hi' ? found.nameHi : found.name
  }

  const handleMarkComplete = async () => {
    if (!session || !activeBooking) return
    setSubmitting(true)
    try {
      await backend.markWorkCompleted(session, activeBooking.id)
      showToast(t('completionSent'), {
        description: t('stillBusyNote'),
        tone: 'success',
      })
    } catch (err) {
      showToast('Could not submit completion', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageTransition className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
          {t('activeWorkHeading')}
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">{t('stillBusyNote')}</p>
      </div>

      {!activeBooking ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title={t('noActiveWork')}
          description={t('noActiveWorkSub')}
          action={
            <Link to="/helper/requests">
              <Button size="sm">{t('incomingRequestsHeading')}</Button>
            </Link>
          }
        />
      ) : (
        <Card padding="lg" className="space-y-5 border-2 border-emerald-200">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold text-navy-900">
                {getLocalizedServiceName(
                  activeBooking.serviceId,
                  activeBooking.serviceNameSnapshot,
                )}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-500" />
                {formatDateLabel(activeBooking.serviceDate)} •{' '}
                {formatTime(activeBooking.requestedTimeMs, society.timezone)} •{' '}
                {activeBooking.estimatedDurationMinutes} {t('minutes')}
              </p>
            </div>
            <BookingStatusBadge status={activeBooking.status} language={language} />
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('residentDetails')}
            </p>
            <div className="flex items-center gap-3 text-base font-bold text-navy-900">
              <User className="h-5 w-5 text-navy-700 shrink-0" />
              <span>{activeBooking.residentName}</span>
            </div>
            <div className="flex items-center gap-3 text-base font-semibold text-navy-900">
              <MapPin className="h-5 w-5 text-emerald-700 shrink-0" />
              <span>
                {t('flatLabel')} {activeBooking.residentFlatNumber}, {activeBooking.residentBlock}
              </span>
            </div>
            {activeBooking.residentPhone && (
              <a
                href={`tel:${activeBooking.residentPhone}`}
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto h-12 px-5 rounded-2xl bg-white border border-slate-300 text-base font-bold text-navy-900 hover:bg-slate-50 transition-colors"
              >
                <Phone className="h-5 w-5 text-emerald-700" />
                <span>
                  {t('callResident')} ({activeBooking.residentPhone})
                </span>
              </a>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('instructions')}
            </p>
            <p className="text-sm text-slate-800 mt-1">
              {activeBooking.instructions || t('noInstructions')}
            </p>
          </div>

          {activeBooking.status === 'accepted' && (
            <Button
              size="lg"
              variant="success"
              fullWidth
              loading={submitting}
              leftIcon={<CheckCircle2 className="h-5 w-5" />}
              onClick={handleMarkComplete}
            >
              {submitting ? t('markingCompleted') : t('markCompleted')}
            </Button>
          )}

          {activeBooking.status === 'completion_pending' && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-sky-50 border border-sky-200 p-4 text-sm text-sky-900">
              <Info className="h-5 w-5 shrink-0 text-sky-700 mt-0.5" />
              <div>
                <p className="font-bold">{t('waitingConfirmation')}</p>
                <p className="text-xs mt-0.5">{t('stillBusyNote')}</p>
              </div>
            </div>
          )}

          {activeBooking.status === 'disputed' && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-700 mt-0.5" />
              <div>
                <p className="font-bold">{t('disputedNote')}</p>
                {activeBooking.disputeReason && (
                  <p className="text-xs mt-1">{activeBooking.disputeReason}</p>
                )}
              </div>
            </div>
          )}
        </Card>
      )}
    </PageTransition>
  )
}
