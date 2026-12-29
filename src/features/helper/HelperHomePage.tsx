import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  Lock,
  MapPin,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { BookingStatusBadge, CountdownTimer } from '../../components/booking/BookingParts'
import { FreeBusyToggle } from '../../components/helper/FreeBusyToggle'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { formatTime } from '../../domain/time'
import type { AvailabilityStatus } from '../../domain/types'
import { useI18n } from '../../i18n/I18nContext'
import { backend } from '../../services/backend'
import { useHelperSnapshot } from './HelperLayout'

export function HelperHomePage() {
  const { society, user, incomingOffers, activeBooking, services } = useHelperSnapshot()
  const { session } = useAuth()
  const { t, language } = useI18n()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [updatingAvail, setUpdatingAvail] = useState(false)
  const [acceptingId, setAcceptingId] = useState<string | null>(null)
  const [rejectingId, setRejectingId] = useState<string | null>(null)

  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening')
  const firstName = user.name.split(' ')[0]

  const getLocalizedServiceName = (serviceId: string, fallback: string) => {
    const found = services.find((s) => s.id === serviceId)
    if (!found) return fallback
    return language === 'hi' ? found.nameHi : found.name
  }

  const handleToggleAvailability = async (next: AvailabilityStatus) => {
    if (!session) return
    setUpdatingAvail(true)
    try {
      const result = await backend.setHelperAvailability(session, next)
      if (result.availability === 'free') {
        showToast(language === 'hi' ? 'आप अब फ्री हैं' : 'You are now FREE', {
          description:
            result.reverseMatchedCount > 0
              ? `${result.reverseMatchedCount} pending request(s) matched your services!`
              : t('freeDesc'),
          tone: 'success',
        })
      } else {
        showToast(language === 'hi' ? 'आप अब व्यस्त हैं' : 'You are now BUSY', {
          description: t('busyDesc'),
          tone: 'info',
        })
      }
    } catch (err) {
      showToast('Could not update availability', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setUpdatingAvail(false)
    }
  }

  const handleAccept = async (offerId: string) => {
    if (!session) return
    setAcceptingId(offerId)
    try {
      await backend.acceptOffer(session, offerId)
      showToast(t('offerAcceptedToast'), { tone: 'success' })
      navigate('/helper/active')
    } catch (err) {
      showToast('Could not accept request', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setAcceptingId(null)
    }
  }

  const handleReject = async (offerId: string) => {
    if (!session) return
    setRejectingId(offerId)
    try {
      await backend.rejectOffer(session, offerId)
      showToast(t('offerRejectedToast'), { tone: 'info' })
    } catch (err) {
      showToast('Could not decline request', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setRejectingId(null)
    }
  }

  return (
    <PageTransition className="space-y-6">
      {/* Simple High-Clarity Greeting */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{society.name}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy-900">
            {greeting}, {firstName}
          </h1>
        </div>
        <Badge tone={user.isVerified ? 'free' : 'warning'} dot className="py-1.5 px-3">
          {user.isVerified ? (
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" /> {t('verified')}
            </span>
          ) : (
            t('unverified')
          )}
        </Badge>
      </div>

      {/* SIGNATURE FREE / BUSY TOGGLE */}
      <FreeBusyToggle
        availability={user.availability}
        isVerified={user.isVerified}
        hasActiveBooking={Boolean(user.activeBookingId)}
        isUpdating={updatingAvail}
        onToggle={handleToggleAvailability}
      />

      {/* Active Work Banner */}
      {activeBooking && (
        <Card className="border-l-4 border-l-emerald-600 bg-emerald-50/35">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  {t('activeWorkHeading')}
                </span>
                <BookingStatusBadge status={activeBooking.status} language={language} />
              </div>
              <h2 className="text-xl font-bold text-navy-900">
                {getLocalizedServiceName(activeBooking.serviceId, activeBooking.serviceNameSnapshot)}
              </h2>
              <p className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-emerald-700 shrink-0" />
                {activeBooking.residentName} • {t('flatLabel')} {activeBooking.residentFlatNumber}
              </p>
            </div>
            <Link to="/helper/active" className="shrink-0">
              <Button size="md" rightIcon={<ArrowRight className="h-4 w-4" />}>
                {t('navActiveWork')}
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Incoming Booking Requests */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
            <span>{t('incomingRequestsHeading')}</span>
            {incomingOffers.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold tabular-nums">
                {incomingOffers.length}
              </span>
            )}
          </h2>
          {incomingOffers.length > 0 && (
            <Link
              to="/helper/requests"
              className="text-sm font-semibold text-navy-800 hover:underline"
            >
              View all
            </Link>
          )}
        </div>

        {incomingOffers.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title={t('noIncomingRequests')}
            description={
              user.availability === 'free'
                ? t('noIncomingRequestsFree')
                : t('noIncomingRequestsBusy')
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AnimatePresence initial={false}>
              {incomingOffers.map((offer) => (
                <motion.div
                  key={offer.id}
                  layout
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Card className="h-full flex flex-col border-2 border-slate-200 hover:border-navy-200">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xl font-extrabold text-navy-900">
                          {getLocalizedServiceName(offer.serviceId, offer.serviceName)}
                        </h3>
                        <p className="text-sm font-medium text-slate-600 mt-0.5">
                          {offer.minimalResidentContext}
                        </p>
                      </div>
                      <CountdownTimer expiresAt={offer.expiresAt} label={t('expiresIn')} />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-3 text-sm font-semibold text-navy-900">
                      <span className="inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl">
                        <Clock className="h-4 w-4 text-slate-600" />
                        {formatTime(offer.requestedTimeMs, society.timezone)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl">
                        {offer.estimatedDurationMinutes} {t('minutes')}
                      </span>
                    </div>

                    {offer.instructions && (
                      <p className="mt-3 text-sm text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100">
                        {offer.instructions}
                      </p>
                    )}

                    <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('contactHiddenNotice')}</span>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-2 gap-3 mt-auto">
                      <Button
                        variant="outline"
                        size="lg"
                        loading={rejectingId === offer.id}
                        disabled={acceptingId === offer.id}
                        leftIcon={<XCircle className="h-4.5 w-4.5 text-slate-500" />}
                        onClick={() => handleReject(offer.id)}
                      >
                        {rejectingId === offer.id ? t('rejecting') : t('reject')}
                      </Button>
                      <Button
                        variant="success"
                        size="lg"
                        loading={acceptingId === offer.id}
                        disabled={rejectingId === offer.id}
                        leftIcon={<CheckCircle2 className="h-4.5 w-4.5" />}
                        onClick={() => handleAccept(offer.id)}
                      >
                        {acceptingId === offer.id ? t('accepting') : t('accept')}
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>
    </PageTransition>
  )
}
