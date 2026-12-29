import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Clock, Inbox, Lock, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { CountdownTimer } from '../../components/booking/BookingParts'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { formatTime } from '../../domain/time'
import { useI18n } from '../../i18n/I18nContext'
import { backend } from '../../services/backend'
import { useHelperSnapshot } from './HelperLayout'

export function HelperRequestsPage() {
  const { society, user, incomingOffers, services } = useHelperSnapshot()
  const { session } = useAuth()
  const { t, language } = useI18n()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [acceptingId, setAcceptingId] = useState<string | null>(null)
  const [rejectingId, setRejectingId] = useState<string | null>(null)

  const getLocalizedServiceName = (serviceId: string, fallback: string) => {
    const found = services.find((s) => s.id === serviceId)
    if (!found) return fallback
    return language === 'hi' ? found.nameHi : found.name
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
    <PageTransition className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
          {t('incomingRequestsHeading')}
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">{t('contactHiddenNotice')}</p>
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
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {incomingOffers.map((offer) => (
              <motion.div
                key={offer.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2 }}
              >
                <Card className="space-y-4 border-2 border-slate-200">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-extrabold text-navy-900">
                        {getLocalizedServiceName(offer.serviceId, offer.serviceName)}
                      </h2>
                      <p className="text-sm text-slate-600">{offer.minimalResidentContext}</p>
                    </div>
                    <CountdownTimer expiresAt={offer.expiresAt} label={t('expiresIn')} />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-xs font-semibold text-slate-500">{t('requestedFor')}</p>
                      <p className="text-base font-bold text-navy-900 mt-0.5 flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-slate-500" />
                        {formatTime(offer.requestedTimeMs, society.timezone)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-xs font-semibold text-slate-500">{t('duration')}</p>
                      <p className="text-base font-bold text-navy-900 mt-0.5">
                        {offer.estimatedDurationMinutes} {t('minutes')}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-xs font-semibold text-slate-500">{t('instructions')}</p>
                    <p className="text-sm text-slate-800 mt-0.5">
                      {offer.instructions || t('noInstructions')}
                    </p>
                  </div>

                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="h-3.5 w-3.5" />
                    {t('contactHiddenNotice')}
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      variant="outline"
                      size="lg"
                      loading={rejectingId === offer.id}
                      disabled={acceptingId === offer.id}
                      leftIcon={<XCircle className="h-4.5 w-4.5" />}
                      onClick={() => handleReject(offer.id)}
                    >
                      {t('reject')}
                    </Button>
                    <Button
                      variant="success"
                      size="lg"
                      loading={acceptingId === offer.id}
                      disabled={rejectingId === offer.id}
                      leftIcon={<CheckCircle2 className="h-4.5 w-4.5" />}
                      onClick={() => handleAccept(offer.id)}
                    >
                      {t('accept')}
                    </Button>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </PageTransition>
  )
}
