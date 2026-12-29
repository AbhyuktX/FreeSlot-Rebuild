import { Plus, Search, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { Input } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import type { HelperProfile } from '../../domain/types'
import { backend } from '../../services/backend'
import { useAdminSnapshot } from './AdminLayout'

export function AdminHelpersPage() {
  const { helpers, services } = useAdminSnapshot()
  const { session } = useAuth()
  const { showToast } = useToast()

  const [query, setQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<HelperProfile | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [serviceIds, setServiceIds] = useState<string[]>([])
  const [isVerified, setIsVerified] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return helpers
    return helpers.filter(
      (h) => h.name.toLowerCase().includes(q) || h.phoneE164.includes(q),
    )
  }, [helpers, query])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setPhone('+91')
    setServiceIds(services[0] ? [services[0].id] : [])
    setIsVerified(false)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (h: HelperProfile) => {
    setEditing(h)
    setName(h.name)
    setPhone(h.phoneE164)
    setServiceIds(h.serviceIds)
    setIsVerified(h.isVerified)
    setFormError(null)
    setModalOpen(true)
  }

  const toggleService = (id: string) => {
    setServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!session) return
    setFormError(null)
    setSaving(true)
    try {
      if (editing) {
        await backend.updateHelper(session, {
          helperId: editing.id,
          name,
          phoneE164: phone,
          serviceIds,
          isVerified,
        })
        showToast('Helper updated', { tone: 'success' })
      } else {
        await backend.createHelper(session, {
          name,
          phoneE164: phone,
          serviceIds,
          isVerified,
        })
        showToast('Helper account provisioned', { tone: 'success' })
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save helper.')
    } finally {
      setSaving(false)
    }
  }

  const quickVerifyToggle = async (h: HelperProfile) => {
    if (!session) return
    try {
      await backend.updateHelper(session, {
        helperId: h.id,
        isVerified: !h.isVerified,
      })
      showToast(
        !h.isVerified ? `${h.name} verified` : `${h.name} marked unverified`,
        {
          description: !h.isVerified
            ? 'They can now switch to FREE and receive offers.'
            : 'They are now BUSY and cannot receive new offers.',
          tone: !h.isVerified ? 'success' : 'warning',
        },
      )
    } catch (err) {
      showToast('Update failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    }
  }

  const toggleAccountStatus = async (h: HelperProfile) => {
    if (!session) return
    const next = h.status === 'active' ? 'inactive' : 'active'
    try {
      await backend.updateHelper(session, { helperId: h.id, status: next })
      showToast(`${h.name} marked ${next}`, { tone: 'info' })
    } catch (err) {
      showToast('Update failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    }
  }

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
            Helper Management
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Verify helper profiles, assign services, and monitor live Free/Busy availability.
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          Add Helper
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          placeholder="Search helper by name or phone..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-sm focus:border-navy-700 focus:ring-2 focus:ring-navy-100"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching helpers"
          description="Try another search or add a new helper account."
        />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Helper</th>
                <th className="px-4 py-3">Services</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Live Status</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((h) => (
                <tr key={h.id} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-navy-900">{h.name}</p>
                    <p className="font-mono text-xs text-slate-500">{h.phoneE164}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1 max-w-[230px]">
                      {h.serviceIds.map((id) => {
                        const s = services.find((x) => x.id === id)
                        return s ? (
                          <Badge key={id} tone="navy" className="text-[11px]">
                            {s.name}
                          </Badge>
                        ) : null
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={h.isVerified ? 'free' : 'warning'} dot>
                      {h.isVerified ? 'Verified' : 'Pending'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={h.availability === 'free' ? 'free' : 'busy'} dot>
                      {h.availability === 'free' ? 'FREE' : 'BUSY'}
                      {h.activeBookingId ? ' (Locked)' : ''}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={h.status === 'active' ? 'neutral' : 'danger'}>
                      {h.status === 'active' ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant={h.isVerified ? 'ghost' : 'success'}
                        leftIcon={
                          h.isVerified ? (
                            <ShieldOff className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )
                        }
                        onClick={() => quickVerifyToggle(h)}
                      >
                        {h.isVerified ? 'Revoke' : 'Verify'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(h)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={h.status === 'active' ? 'Deactivate' : 'Activate'}
                        onClick={() => toggleAccountStatus(h)}
                      >
                        {h.status === 'active' ? (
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Helper Profile' : 'Provision Helper Account'}
        subtitle="Only verified active helpers can switch to FREE and receive offers."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Full name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lakshmi Devi"
          />
          <Input
            label="Mobile number"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+919800022006"
          />

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-navy-900">
              Assigned Services
            </label>
            <div className="grid grid-cols-2 gap-2">
              {services.map((s) => {
                const checked = serviceIds.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleService(s.id)}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                      checked
                        ? 'bg-navy-800 text-white border-navy-800'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {s.name}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm font-medium text-navy-900 cursor-pointer">
            <input
              type="checkbox"
              checked={isVerified}
              onChange={(e) => setIsVerified(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            <span>Mark helper as society-verified</span>
          </label>

          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-800">
              {formError}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" fullWidth onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={saving}>
              {editing ? 'Save Changes' : 'Create Helper'}
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
