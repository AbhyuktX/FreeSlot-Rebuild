import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { BookingStatusBadge, CountdownTimer } from '../../components/booking/BookingParts'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { OPEN_BOOKING_STATUSES } from '../../domain/constants'
import { formatDateLabel, formatDateTime, formatTime } from '../../domain/time'
import { backend } from '../../services/backend'
import { useResidentSnapshot } from './ResidentLayout'

export function ResidentBookingsPage() {
  const { society, bookings } = useResidentSnapshot()
  const { session } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState<'active' | 'history'>('active')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [disputeTargetId, setDisputeTargetId] = useState<string | null>(null)
  const [disputeReason, setDisputeReason] = useState('')

  const activeBookings = bookings.filter((b) => OPEN_BOOKING_STATUSES.includes(b.status))
  const historyBookings = bookings.filter((b) => !OPEN_BOOKING_STATUSES.includes(b.status))
  const shown = tab === 'active' ? activeBookings : historyBookings

  const handleCancel = async (bookingId: string) => {
    if (!session) return
    setBusyId(bookingId)
    try {
      await backend.cancelBooking(session, bookingId, 'Cancelled by resident')
      showToast('Booking cancelled', {
        description: 'Your request has been cancelled.',
        tone: 'info',
      })
    } catch (err) {
      showToast('Could not cancel', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleConfirm = async (bookingId: string) => {
    if (!session) return
    setBusyId(bookingId)
    try {
      await backend.confirmBookingCompletion(session, bookingId)
      showToast('Completion confirmed', {
        description: 'Booking marked as Completed.',
        tone: 'success',
      })
    } catch (err) {
      showToast('Could not confirm', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleDisputeSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!session || !disputeTargetId) return
    setBusyId(disputeTargetId)
    try {
      await backend.reportBookingIssue(session, disputeTargetId, disputeReason)
      showToast('Issue reported', {
        description: 'Booking moved to Disputed for Society Admin review.',
        tone: 'warning',
      })
      setDisputeTargetId(null)
      setDisputeReason('')
    } catch (err) {
      showToast('Could not submit issue', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <PageTransition className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Your Bookings</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Track active requests, confirm completed work, and review past services.
        </p>
      </div>

      <div className="inline-flex p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            tab === 'active' ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          Active ({activeBookings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            tab === 'history' ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          History ({historyBookings.length})
        </button>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck2 className="h-6 w-6" />}
          title={tab === 'active' ? 'No active bookings' : 'No booking history yet'}
          description={
            tab === 'active'
              ? 'Request a verified helper from the Home screen whenever you need same-day help.'
              : 'Completed, expired, and cancelled bookings will appear here chronologically.'
          }
          action={
            tab === 'active' ? (
              <Link to="/resident">
                <Button size="sm">Browse Services</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {shown.map((booking) => (
            <Card key={booking.id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-navy-900">
                      {booking.serviceNameSnapshot}
                    </h2>
                    <BookingStatusBadge status={booking.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDateLabel(booking.serviceDate)} •{' '}
                      {formatTime(booking.requestedTimeMs, society.timezone)}
                    </span>
                    <span>•</span>
                    <span>{booking.estimatedDurationMinutes} min</span>
                    <span>•</span>
                    <span className="font-mono text-[11px]">{booking.id}</span>
                  </p>
                </div>

                {booking.status === 'pending' && <CountdownTimer expiresAt={booking.expiresAt} />}
              </div>

              {booking.instructions && (
                <p className="text-sm text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                  {booking.instructions}
                </p>
              )}

              {booking.status === 'pending' && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-600">
                    {booking.activeOfferCount > 0
                      ? `Waiting for acceptance (${booking.activeOfferCount} active offer${booking.activeOfferCount === 1 ? '' : 's'}).`
                      : 'No eligible Free helpers right now. Request stays open until expiry or acceptance.'}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busyId === booking.id}
                    leftIcon={<XCircle className="h-4 w-4" />}
                    onClick={() => handleCancel(booking.id)}
                  >
                    Cancel Request
                  </Button>
                </div>
              )}

              {booking.assignedHelperNameSnapshot && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Assigned Helper
                    </p>
                    <p className="text-sm font-bold text-navy-900 mt-0.5 flex items-center gap-1.5">
                      <span>{booking.assignedHelperNameSnapshot}</span>
                      {booking.assignedHelperVerifiedSnapshot && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <ShieldCheck className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </p>
                  </div>
                  {booking.helperContactPhone && (
                    <a
                      href={`tel:${booking.helperContactPhone}`}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      <Phone className="h-4 w-4 text-emerald-700" />
                      <span>{booking.helperContactPhone}</span>
                    </a>
                  )}
                </div>
              )}

              {booking.status === 'accepted' && (
                <div className="flex flex-wrap gap-2 justify-end pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<AlertTriangle className="h-4 w-4 text-rose-600" />}
                    onClick={() => {
                      setDisputeTargetId(booking.id)
                      setDisputeReason('')
                    }}
                  >
                    Report Issue
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busyId === booking.id}
                    onClick={() => handleCancel(booking.id)}
                  >
                    Cancel Booking
                  </Button>
                </div>
              )}

              {booking.status === 'completion_pending' && (
                <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-sky-950">
                      Helper marked this work as completed
                    </p>
                    <p className="text-xs text-sky-900/80 mt-0.5">
                      Please confirm if the service was completed satisfactorily, or report an issue.
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDisputeTargetId(booking.id)
                        setDisputeReason('')
                      }}
                    >
                      Report Issue
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      loading={busyId === booking.id}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() => handleConfirm(booking.id)}
                    >
                      Confirm Completed
                    </Button>
                  </div>
                </div>
              )}

              {booking.status === 'disputed' && booking.disputeReason && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900">
                  <strong>Reported issue:</strong> {booking.disputeReason} — Pending Society Admin review.
                </div>
              )}

              {booking.completedAt && (
                <p className="text-xs text-slate-500">
                  Completed on {formatDateTime(booking.completedAt, society.timezone)}
                </p>
              )}
              {booking.disputeResolution && (
                <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                  <strong>Admin resolution:</strong> {booking.disputeResolution}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={disputeTargetId !== null}
        onClose={() => setDisputeTargetId(null)}
        title="Report an Issue"
        subtitle="Automatic completion is paused while your Society Admin reviews this booking."
        maxWidth="sm"
      >
        <form onSubmit={handleDisputeSubmit} className="space-y-4">
          <Textarea
            label="What went wrong?"
            rows={4}
            required
            maxLength={400}
            placeholder="Describe the issue clearly so the Society Admin can review it fairly."
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              fullWidth
              onClick={() => setDisputeTargetId(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              fullWidth
              loading={busyId === disputeTargetId}
            >
              Submit Issue
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
