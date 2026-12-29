import { History, Plus, Search, UserCheck, UserX } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { BookingStatusBadge } from '../../components/booking/BookingParts'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { Input } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { formatDateLabel, formatTime } from '../../domain/time'
import type { ResidentProfile } from '../../domain/types'
import { backend } from '../../services/backend'
import { useAdminSnapshot } from './AdminLayout'

export function AdminResidentsPage() {
  const { society, residents, bookings } = useAdminSnapshot()
  const { session } = useAuth()
  const { showToast } = useToast()

  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<ResidentProfile | null>(null)
  const [historyFor, setHistoryFor] = useState<ResidentProfile | null>(null)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [block, setBlock] = useState('Tower A')
  const [flatNumber, setFlatNumber] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return residents
    return residents.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.flatNumber.toLowerCase().includes(q) ||
        r.phoneE164.includes(q),
    )
  }, [residents, query])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setPhone('+91')
    setBlock('Tower A')
    setFlatNumber('')
    setFormError(null)
    setCreateOpen(true)
  }

  const openEdit = (resident: ResidentProfile) => {
    setEditing(resident)
    setName(resident.name)
    setPhone(resident.phoneE164)
    setBlock(resident.block)
    setFlatNumber(resident.flatNumber)
    setFormError(null)
    setCreateOpen(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!session) return
    setFormError(null)
    setSaving(true)
    try {
      if (editing) {
        await backend.updateResident(session, {
          residentId: editing.id,
          name,
          phoneE164: phone,
          block,
          flatNumber,
        })
        showToast('Resident updated', { tone: 'success' })
      } else {
        await backend.createResident(session, {
          name,
          phoneE164: phone,
          block,
          flatNumber,
        })
        showToast('Resident account provisioned', {
          description: 'They can now sign in with their mobile OTP.',
          tone: 'success',
        })
      }
      setCreateOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save resident.')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (r: ResidentProfile) => {
    if (!session) return
    const next = r.status === 'active' ? 'inactive' : 'active'
    try {
      await backend.updateResident(session, { residentId: r.id, status: next })
      showToast(`${r.name} marked ${next}`, { tone: 'info' })
    } catch (err) {
      showToast('Failed to update status', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    }
  }

  const residentHistory = historyFor
    ? bookings.filter((b) => b.residentId === historyFor.id)
    : []

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
            Resident Management
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Only Society Admin can provision resident accounts and assign phone numbers.
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          Add Resident
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          placeholder="Search by name, flat, or phone..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-sm focus:border-navy-700 focus:ring-2 focus:ring-navy-100"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching residents"
          description="Try a different search query or provision a new resident account."
        />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Resident</th>
                <th className="px-4 py-3">Residence</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Onboarding</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3.5 font-bold text-navy-900">{r.name}</td>
                  <td className="px-4 py-3.5 text-slate-700">
                    Flat {r.flatNumber} • {r.block}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-700">{r.phoneE164}</td>
                  <td className="px-4 py-3.5">
                    <Badge tone={r.authUid ? 'free' : 'neutral'}>
                      {r.authUid ? 'Identity Linked' : 'Awaiting First OTP'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={r.status === 'active' ? 'free' : 'danger'} dot>
                      {r.status === 'active' ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<History className="h-3.5 w-3.5" />}
                        onClick={() => setHistoryFor(r)}
                      >
                        History
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={r.status === 'active' ? 'Deactivate' : 'Activate'}
                        onClick={() => toggleStatus(r)}
                      >
                        {r.status === 'active' ? (
                          <UserX className="h-4 w-4 text-rose-600" />
                        ) : (
                          <UserCheck className="h-4 w-4 text-emerald-700" />
                        )}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Create / Edit Resident Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editing ? 'Edit Resident' : 'Provision Resident Account'}
        subtitle="Changing a mobile number requires the resident to re-verify via OTP."
        maxWidth="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Full name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Neha Kapoor"
          />
          <Input
            label="Mobile number (E.164 or 10-digit)"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+919800011005"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Block / Tower"
              required
              value={block}
              onChange={(e) => setBlock(e.target.value)}
              placeholder="Tower A"
            />
            <Input
              label="Flat number"
              required
              value={flatNumber}
              onChange={(e) => setFlatNumber(e.target.value)}
              placeholder="A-301"
            />
          </div>
          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-800">
              {formError}
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" fullWidth onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={saving}>
              {editing ? 'Save Changes' : 'Create Account'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Resident Booking History Modal */}
      <Modal
        open={historyFor !== null}
        onClose={() => setHistoryFor(null)}
        title={historyFor ? `${historyFor.name} — Booking History` : 'Booking History'}
        subtitle={historyFor ? `Flat ${historyFor.flatNumber}, ${historyFor.block}` : ''}
      >
        {residentHistory.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No bookings yet for this resident.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {residentHistory.map((b) => (
              <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-navy-900">{b.serviceNameSnapshot}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateLabel(b.serviceDate)} •{' '}
                    {formatTime(b.requestedTimeMs, society.timezone)}
                    {b.assignedHelperNameSnapshot && ` • ${b.assignedHelperNameSnapshot}`}
                  </p>
                </div>
                <BookingStatusBadge status={b.status} />
              </div>
            ))}
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
