import { RefreshCw, Search, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { BookingStatusBadge } from '../../components/booking/BookingParts'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { OPEN_BOOKING_STATUSES } from '../../domain/constants'
import { formatDateTime } from '../../domain/time'
import type { AdminBookingView, BookingStatus } from '../../domain/types'
import { backend } from '../../services/backend'
import { useAdminSnapshot } from './AdminLayout'

export function AdminBookingsPage() {
  const { society, bookings } = useAdminSnapshot()
  const { session } = useAuth()
  const { showToast } = useToast()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all')
  const [selected, setSelected] = useState<AdminBookingView | null>(null)
  const [actionNote, setActionNote] = useState('')
  const [busy, setBusy] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      if (!q) return true
      return (
        b.id.toLowerCase().includes(q) ||
        b.serviceNameSnapshot.toLowerCase().includes(q) ||
        b.residentNameSnapshot.toLowerCase().includes(q) ||
        (b.assignedHelperNameSnapshot?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [bookings, query, statusFilter])

  const handleResolve = async (outcome: 'completed' | 'cancelled') => {
    if (!session || !selected) return
    setBusy(true)
    try {
      await backend.resolveDispute(session, selected.id, outcome, actionNote || `Resolved as ${outcome} by Admin`)
      showToast(`Dispute resolved as ${outcome}`, { tone: 'success' })
      setSelected(null)
      setActionNote('')
    } catch (err) {
      showToast('Resolution failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleAdminCancel = async () => {
    if (!session || !selected) return
    setBusy(true)
    try {
      await backend.adminCancelBooking(session, selected.id, actionNote || 'Cancelled by Society Admin')
      showToast('Booking cancelled', { tone: 'info' })
      setSelected(null)
      setActionNote('')
    } catch (err) {
      showToast('Cancel failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleRedistribute = async (bookingId: string) => {
    if (!session) return
    setBusy(true)
    try {
      const res = await backend.adminTriggerRedistribution(session, bookingId)
      showToast('Redistribution checked', {
        description:
          res.newlyNotified > 0
            ? `Notified ${res.newlyNotified} newly eligible Free helper(s).`
            : 'No additional eligible Free helpers found.',
        tone: 'info',
      })
    } catch (err) {
      showToast('Failed to redistribute', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageTransition className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
          Booking Management
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Full operational trace including active offer counts, expiry, redistribution, and dispute review.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Search ID, service, resident, or helper..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-sm focus:border-navy-700 focus:ring-2 focus:ring-navy-100"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'all')}
          className="h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-medium text-navy-900"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="completion_pending">Completion Pending</option>
          <option value="completed">Completed</option>
          <option value="disputed">Disputed</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching bookings"
          description="Try clearing the search query or choosing a different status filter."
        />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Booking ID</th>
                <th className="px-3 py-3">Service</th>
                <th className="px-3 py-3">Resident</th>
                <th className="px-3 py-3">Helper</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Created / Expiry</th>
                <th className="px-3 py-3">Offers</th>
                <th className="px-3 py-3">Last Redistributed</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3.5 font-mono text-[11px] text-slate-600">{b.id}</td>
                  <td className="px-3 py-3.5 font-bold text-navy-900">{b.serviceNameSnapshot}</td>
                  <td className="px-3 py-3.5 text-slate-700">
                    <span className="font-semibold text-navy-900">{b.residentNameSnapshot}</span>
                    <span className="block text-slate-500">{b.residentFlatNumber}</span>
                  </td>
                  <td className="px-3 py-3.5 text-slate-700">
                    {b.assignedHelperNameSnapshot ?? <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-3 py-3.5">
                    <BookingStatusBadge status={b.status} />
                  </td>
                  <td className="px-3 py-3.5 text-slate-600 space-y-0.5">
                    <div>{formatDateTime(b.createdAt, society.timezone)}</div>
                    <div className="text-slate-400">
                      Exp: {formatDateTime(b.expiresAt, society.timezone)}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700">
                    <span className="font-bold">{b.activeOfferCount}</span> active / {b.totalOfferCount} total
                    {b.rejectedOfferCount > 0 && (
                      <span className="block text-rose-600">{b.rejectedOfferCount} rejected</span>
                    )}
                  </td>
                  <td className="px-3 py-3.5 text-slate-600">
                    {b.lastRedistributedAt
                      ? formatDateTime(b.lastRedistributedAt, society.timezone)
                      : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button
                      size="sm"
                      variant={b.status === 'disputed' ? 'danger' : 'outline'}
                      onClick={() => {
                        setSelected(b)
                        setActionNote('')
                      }}
                    >
                      {b.status === 'disputed' ? 'Resolve' : 'Details'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.serviceNameSnapshot} (${selected.id})` : 'Booking Details'}
        subtitle={
          selected
            ? `${selected.residentNameSnapshot} • Flat ${selected.residentFlatNumber}`
            : ''
        }
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <BookingStatusBadge status={selected.status} />
              <span className="text-xs text-slate-500">
                Created {formatDateTime(selected.createdAt, society.timezone)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs">
              <div>
                <p className="text-slate-500">Resident Contact</p>
                <p className="font-bold text-navy-900 mt-0.5">{selected.residentPhone || '—'}</p>
              </div>
              <div>
                <p className="text-slate-500">Assigned Helper</p>
                <p className="font-bold text-navy-900 mt-0.5">
                  {selected.assignedHelperNameSnapshot ?? 'Unassigned'}
                  {selected.helperPhone && ` (${selected.helperPhone})`}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Offers Broadcast</p>
                <p className="font-bold text-navy-900 mt-0.5">
                  {selected.activeOfferCount} active • {selected.supersededOfferCount} superseded •{' '}
                  {selected.rejectedOfferCount} rejected
                </p>
              </div>
              <div>
                <p className="text-slate-500">Redistributions</p>
                <p className="font-bold text-navy-900 mt-0.5">{selected.redistributionCount}</p>
              </div>
            </div>

            {selected.instructions && (
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-700">
                <strong>Resident instructions:</strong> {selected.instructions}
              </div>
            )}

            {selected.status === 'disputed' && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4" /> Dispute Reported
                </p>
                <p className="text-sm text-rose-950">{selected.disputeReason}</p>
              </div>
            )}

            {selected.status === 'pending' && (
              <Button
                variant="outline"
                size="sm"
                loading={busy}
                leftIcon={<RefreshCw className="h-4 w-4" />}
                onClick={() => handleRedistribute(selected.id)}
              >
                Check & Redistribute to Newly Eligible Free Helpers
              </Button>
            )}

            {OPEN_BOOKING_STATUSES.includes(selected.status) && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <Textarea
                  label={
                    selected.status === 'disputed'
                      ? 'Resolution note (required for audit)'
                      : 'Admin reason (optional)'
                  }
                  rows={2}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={
                    selected.status === 'disputed'
                      ? 'Record outcome after speaking with resident and helper.'
                      : 'Reason for exceptional admin action...'
                  }
                />

                {selected.status === 'disputed' ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      variant="outline"
                      fullWidth
                      loading={busy}
                      onClick={() => handleResolve('cancelled')}
                    >
                      Resolve as Cancelled
                    </Button>
                    <Button
                      variant="success"
                      fullWidth
                      loading={busy}
                      onClick={() => handleResolve('completed')}
                    >
                      Resolve as Completed
                    </Button>
                  </div>
                ) : (
                  <Button variant="danger" size="sm" loading={busy} onClick={handleAdminCancel}>
                    Force Cancel Booking
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
