import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { BookingStatusBadge, CountdownTimer, ServiceIcon } from '../../components/booking/BookingParts'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { PageTransition } from '../../components/ui/Feedback'
import { Input, Select, Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { DURATION_OPTIONS_MINUTES, OPEN_BOOKING_STATUSES } from '../../domain/constants'
import {
  formatDateLabel,
  formatTime,
  getLocalDateString,
  getSuggestedTimeInputValue,
  zonedWallTimeToEpochMs,
} from '../../domain/time'
import type { ServiceAvailabilitySummary } from '../../domain/types'
import { backend } from '../../services/backend'
import { useResidentSnapshot } from './ResidentLayout'

export function ResidentHomePage() {
  const snapshot = useResidentSnapshot()
  const { session } = useAuth()
  const { showToast } = useToast()

  const { society, user, services, bookings, serverTimeMs } = snapshot
  const todayLocal = getLocalDateString(serverTimeMs, society.timezone)

  const [selected, setSelected] = useState<ServiceAvailabilitySummary | null>(null)
  const [timeInput, setTimeInput] = useState(() =>
    getSuggestedTimeInputValue(serverTimeMs, society.timezone, 30),
  )
  const [duration, setDuration] = useState(60)
  const [instructions, setInstructions] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const openBookings = useMemo(
    () => bookings.filter((b) => OPEN_BOOKING_STATUSES.includes(b.status)),
    [bookings],
  )
  const recentHistory = useMemo(
    () => bookings.filter((b) => !OPEN_BOOKING_STATUSES.includes(b.status)).slice(0, 3),
    [bookings],
  )

  const totalFreeSlots = useMemo(() => {
    const anyFree = services.reduce((max, s) => Math.max(max, s.eligibleFreeCount), 0)
    return anyFree
  }, [services])

  const openRequestModal = (item: ServiceAvailabilitySummary) => {
    setSelected(item)
    setDuration(item.service.defaultDurationMinutes)
    setTimeInput(getSuggestedTimeInputValue(snapshot.serverTimeMs, society.timezone, 30))
    setInstructions('')
    setFormError(null)
  }

  const handleSubmitBooking = async (e: FormEvent) => {
    e.preventDefault()
    if (!session || !selected) return
    setFormError(null)
    setSubmitting(true)
    try {
      const requestedTimeMs = zonedWallTimeToEpochMs(todayLocal, timeInput, society.timezone)
      await backend.createBooking(session, {
        serviceId: selected.service.id,
        requestedTimeMs,
        estimatedDurationMinutes: duration,
        instructions,
      })
      showToast(
        selected.eligibleFreeCount > 0
          ? `${selected.service.name} request broadcast`
          : `${selected.service.name} request queued`,
        {
          description:
            selected.eligibleFreeCount > 0
              ? `Sent simultaneously to ${selected.eligibleFreeCount} eligible Free helper(s).`
              : `No Free helpers right now. Request stays pending for ${society.bookingExpiryMinutes} minutes.`,
          tone: selected.eligibleFreeCount > 0 ? 'success' : 'warning',
        },
      )
      setSelected(null)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create booking request.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmCompletion = async (bookingId: string) => {
    if (!session) return
    setConfirmingId(bookingId)
    try {
      await backend.confirmBookingCompletion(session, bookingId)
      showToast('Completion confirmed', {
        description: 'Thank you! The booking is now marked Completed.',
        tone: 'success',
      })
    } catch (err) {
      showToast('Action failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setConfirmingId(null)
    }
  }

  const firstName = user.name.split(' ')[0]

  return (
    <PageTransition className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-navy-700" />
            <span>
              {society.name} • Flat {user.flatNumber}
            </span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy-900 mt-1">
            Hello, {firstName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Same-day booking for {formatDateLabel(todayLocal)}. Only verified Free helpers are counted below.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge tone={totalFreeSlots > 0 ? 'free' : 'busy'} dot className="py-1.5 px-3 text-xs">
            {totalFreeSlots > 0
              ? 'Verified helpers available now'
              : 'All helpers currently busy'}
          </Badge>
        </div>
      </div>

      {/* Active / Pending Booking Summary */}
      {openBookings.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Active Requests ({openBookings.length})
            </h2>
            <Link
              to="/resident/bookings"
              className="text-sm font-semibold text-navy-800 hover:underline inline-flex items-center gap-1"
            >
              Manage all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {openBookings.slice(0, 2).map((booking) => (
              <Card
                key={booking.id}
                className={`border-l-4 ${
                  booking.status === 'completion_pending'
                    ? 'border-l-sky-500'
                    : booking.status === 'accepted'
                      ? 'border-l-emerald-500'
                      : booking.status === 'disputed'
                        ? 'border-l-rose-500'
                        : 'border-l-amber-500'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-navy-900">
                      {booking.serviceNameSnapshot}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTime(booking.requestedTimeMs, society.timezone)} •{' '}
                      {booking.estimatedDurationMinutes} min
                    </p>
                  </div>
                  <BookingStatusBadge status={booking.status} />
                </div>

                {booking.status === 'pending' && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      {booking.activeOfferCount > 0
                        ? `Broadcast to ${booking.activeOfferCount} eligible Free helper(s).`
                        : 'No Free helpers right now. Will auto-notify when one turns Free.'}
                    </p>
                    <CountdownTimer expiresAt={booking.expiresAt} />
                  </div>
                )}

                {(booking.status === 'accepted' || booking.status === 'completion_pending') && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-navy-900 flex items-center gap-1.5 truncate">
                          {booking.assignedHelperNameSnapshot}
                          {booking.assignedHelperVerifiedSnapshot && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                              <ShieldCheck className="h-3 w-3" /> Verified
                            </span>
                          )}
                        </p>
                        {booking.helperContactPhone && (
                          <a
                            href={`tel:${booking.helperContactPhone}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:underline mt-0.5"
                          >
                            <Phone className="h-3 w-3" />
                            {booking.helperContactPhone}
                          </a>
                        )}
                      </div>
                      {booking.status === 'completion_pending' && (
                        <Button
                          size="sm"
                          variant="success"
                          loading={confirmingId === booking.id}
                          leftIcon={<CheckCircle2 className="h-4 w-4" />}
                          onClick={() => handleConfirmCompletion(booking.id)}
                        >
                          Confirm
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {booking.status === 'disputed' && (
                  <p className="mt-3 pt-3 border-t border-slate-100 text-xs font-medium text-rose-700 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Issue reported — Society Admin is reviewing this booking.
                  </p>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Service Discovery Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-navy-900">Choose a Service</h2>
            <p className="text-xs text-slate-500">
              Live count shows verified, active helpers currently marked FREE.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((item) => {
            const hasFree = item.eligibleFreeCount > 0
            return (
              <Card
                key={item.service.id}
                interactive
                className="flex flex-col h-full"
                padding="md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-navy-50 border border-navy-100 text-navy-800 flex items-center justify-center shrink-0">
                    <ServiceIcon icon={item.service.icon} className="h-5.5 w-5.5" />
                  </div>
                  <Badge tone={hasFree ? 'free' : 'busy'} dot>
                    {item.eligibleFreeCount} Free
                  </Badge>
                </div>

                <h3 className="text-base font-bold text-navy-900 mt-4">{item.service.name}</h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed flex-1">
                  {item.service.description}
                </p>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500">
                    ~{item.service.defaultDurationMinutes} min typical
                  </span>
                  <Button
                    size="sm"
                    variant={hasFree ? 'primary' : 'outline'}
                    onClick={() => openRequestModal(item)}
                  >
                    Request
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Recent Booking History */}
      {recentHistory.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-900">Recent History</h2>
            <Link
              to="/resident/bookings"
              className="text-sm font-semibold text-navy-800 hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <Card padding="none" className="divide-y divide-slate-100">
            {recentHistory.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-navy-900 truncate">
                    {b.serviceNameSnapshot}
                    {b.assignedHelperNameSnapshot && (
                      <span className="font-normal text-slate-500">
                        {' '}
                        • {b.assignedHelperNameSnapshot}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    {formatDateLabel(b.serviceDate)} • {formatTime(b.requestedTimeMs, society.timezone)}
                  </p>
                </div>
                <BookingStatusBadge status={b.status} />
              </div>
            ))}
          </Card>
        </section>
      )}

      {/* Same-Day Booking Request Modal */}
      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `Request ${selected.service.name}` : 'Request Service'}
        subtitle={`Same-day request • ${formatDateLabel(todayLocal)} (${society.timezone})`}
      >
        {selected && (
          <form onSubmit={handleSubmitBooking} className="space-y-4">
            <div
              className={`rounded-2xl border p-3.5 flex items-start gap-2.5 text-sm ${
                selected.eligibleFreeCount > 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <Info className="h-4.5 w-4.5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {selected.eligibleFreeCount > 0
                    ? `${selected.eligibleFreeCount} eligible Free helper${selected.eligibleFreeCount === 1 ? '' : 's'} right now`
                    : 'No eligible Free helpers right now'}
                </p>
                <p className="text-xs mt-0.5 opacity-90 leading-relaxed">
                  {selected.eligibleFreeCount > 0
                    ? `Your request will be broadcast simultaneously. First valid acceptance wins. Expires in ${society.bookingExpiryMinutes} minutes if unaccepted.`
                    : `Your request stays pending for ${society.bookingExpiryMinutes} minutes. If a verified helper becomes Free, they will be notified automatically. Availability is not guaranteed.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Requested time (today)"
                type="time"
                value={timeInput}
                onChange={(e) => setTimeInput(e.target.value)}
                required
                hint="Must be a future time today."
              />
              <Select
                label="Estimated duration"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                {DURATION_OPTIONS_MINUTES.map((mins) => (
                  <option key={mins} value={mins}>
                    {mins} minutes
                  </option>
                ))}
              </Select>
            </div>

            <Textarea
              label="Instructions (optional)"
              rows={3}
              maxLength={300}
              placeholder="e.g. Focus on living room and kitchen floor. Please ring bell at arrival."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              hint="Your flat number and phone remain hidden until a helper accepts."
            />

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800">
                {formError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => setSelected(null)}
              >
                Cancel
              </Button>
              <Button type="submit" fullWidth loading={submitting}>
                Send Request
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </PageTransition>
  )
}
