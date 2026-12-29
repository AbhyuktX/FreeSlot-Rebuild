import { Plus, QrCode, RotateCcw, Save } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { QrAccessModal } from '../../components/layout/QrAccessModal'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { PageTransition } from '../../components/ui/Feedback'
import { Input, Select } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import type { ServiceCategory } from '../../domain/types'
import { backend, isDemoSimulationMode } from '../../services/backend'
import { useAdminSnapshot } from './AdminLayout'

export function AdminSettingsPage() {
  const { society, services } = useAdminSnapshot()
  const { session } = useAuth()
  const { showToast } = useToast()

  const [socName, setSocName] = useState(society.name)
  const [socAddress, setSocAddress] = useState(society.address)
  const [expiryMins, setExpiryMins] = useState(society.bookingExpiryMinutes)
  const [savingSoc, setSavingSoc] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)

  const [svcModalOpen, setSvcModalOpen] = useState(false)
  const [svcEditId, setSvcEditId] = useState<string | undefined>(undefined)
  const [svcName, setSvcName] = useState('')
  const [svcNameHi, setSvcNameHi] = useState('')
  const [svcDesc, setSvcDesc] = useState('')
  const [svcDescHi, setSvcDescHi] = useState('')
  const [svcIcon, setSvcIcon] = useState<ServiceCategory['icon']>('sparkles')
  const [svcDuration, setSvcDuration] = useState(60)
  const [svcActive, setSvcActive] = useState(true)
  const [savingSvc, setSavingSvc] = useState(false)

  const handleSaveSociety = async (e: FormEvent) => {
    e.preventDefault()
    if (!session) return
    setSavingSoc(true)
    try {
      await backend.updateSocietySettings(session, {
        name: socName,
        address: socAddress,
        bookingExpiryMinutes: Number(expiryMins),
      })
      showToast('Society settings updated', { tone: 'success' })
    } catch (err) {
      showToast('Could not update settings', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setSavingSoc(false)
    }
  }

  const openNewService = () => {
    setSvcEditId(undefined)
    setSvcName('')
    setSvcNameHi('')
    setSvcDesc('')
    setSvcDescHi('')
    setSvcIcon('sparkles')
    setSvcDuration(60)
    setSvcActive(true)
    setSvcModalOpen(true)
  }

  const openEditService = (s: ServiceCategory) => {
    setSvcEditId(s.id)
    setSvcName(s.name)
    setSvcNameHi(s.nameHi)
    setSvcDesc(s.description)
    setSvcDescHi(s.descriptionHi)
    setSvcIcon(s.icon)
    setSvcDuration(s.defaultDurationMinutes)
    setSvcActive(s.isActive)
    setSvcModalOpen(true)
  }

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault()
    if (!session) return
    setSavingSvc(true)
    try {
      await backend.upsertServiceCategory(session, {
        id: svcEditId,
        name: svcName,
        nameHi: svcNameHi,
        description: svcDesc,
        descriptionHi: svcDescHi,
        icon: svcIcon,
        defaultDurationMinutes: svcDuration,
        isActive: svcActive,
      })
      showToast(svcEditId ? 'Service updated' : 'Service category added', { tone: 'success' })
      setSvcModalOpen(false)
    } catch (err) {
      showToast('Could not save service', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      })
    } finally {
      setSavingSvc(false)
    }
  }

  const handleResetDemo = async () => {
    if (!backend.resetDemoData) return
    await backend.resetDemoData()
    showToast('Demo simulation data reset', {
      description: 'Seeded society state has been restored.',
      tone: 'info',
    })
  }

  return (
    <PageTransition className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Society Settings</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage society details, booking expiry policy, and centrally approved service categories.
        </p>
      </div>

      {/* Society Config */}
      <Card>
        <form onSubmit={handleSaveSociety} className="space-y-4">
          <h2 className="text-base font-bold text-navy-900">Society Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Society Name"
              required
              value={socName}
              onChange={(e) => setSocName(e.target.value)}
            />
            <Input
              label="Booking Expiry (minutes)"
              type="number"
              min={5}
              max={60}
              required
              value={expiryMins}
              onChange={(e) => setExpiryMins(Number(e.target.value))}
              hint="Default MVP rule is 15 minutes."
            />
          </div>
          <Input
            label="Address"
            value={socAddress}
            onChange={(e) => setSocAddress(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Authoritative Timezone: <strong className="text-navy-900">{society.timezone}</strong>
            </p>
            <Button
              type="submit"
              loading={savingSoc}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save Settings
            </Button>
          </div>
        </form>
      </Card>

      {/* Service Categories */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-navy-900">Service Categories</h2>
            <p className="text-xs text-slate-500">
              Centrally managed categories shown to residents and assignable to helpers.
            </p>
          </div>
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={openNewService}>
            Add Service
          </Button>
        </div>
        <div className="divide-y divide-slate-100">
          {services.map((s) => (
            <div key={s.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-navy-900">{s.name}</p>
                  <span className="text-xs text-slate-500">({s.nameHi})</span>
                  <Badge tone={s.isActive ? 'free' : 'neutral'}>
                    {s.isActive ? 'Active' : 'Hidden'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">{s.description}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => openEditService(s)}>
                Edit
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* QR Code & Demo Reset */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-navy-900">QR Code Access</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Generate a noticeboard QR code pointing to your HTTPS deployment URL (or LAN address
            during local phone testing). Zero secrets embedded.
          </p>
          <Button
            variant="outline"
            leftIcon={<QrCode className="h-4 w-4" />}
            onClick={() => setQrOpen(true)}
          >
            Open QR Generator
          </Button>
        </Card>

        {isDemoSimulationMode && (
          <Card className="space-y-3 border-amber-200 bg-amber-50/40">
            <h2 className="text-base font-bold text-navy-900">Demonstration Simulation</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              This instance runs the local trusted-backend simulation with real cross-tab sync.
              Reset to clean seeded state before a judge walkthrough.
            </p>
            <Button
              variant="outline"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={handleResetDemo}
            >
              Reset Demo Data
            </Button>
          </Card>
        )}
      </div>

      <Modal
        open={svcModalOpen}
        onClose={() => setSvcModalOpen(false)}
        title={svcEditId ? 'Edit Service Category' : 'Add Service Category'}
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Name (English)"
              required
              value={svcName}
              onChange={(e) => setSvcName(e.target.value)}
            />
            <Input
              label="Name (Hindi)"
              value={svcNameHi}
              onChange={(e) => setSvcNameHi(e.target.value)}
            />
          </div>
          <Input
            label="Description (English)"
            value={svcDesc}
            onChange={(e) => setSvcDesc(e.target.value)}
          />
          <Input
            label="Description (Hindi)"
            value={svcDescHi}
            onChange={(e) => setSvcDescHi(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Icon"
              value={svcIcon}
              onChange={(e) => setSvcIcon(e.target.value as ServiceCategory['icon'])}
            >
              <option value="sparkles">Sparkles (Cleaning)</option>
              <option value="chef-hat">Chef Hat (Cooking)</option>
              <option value="shirt">Shirt (Laundry)</option>
              <option value="droplets">Droplets (Dishwashing)</option>
              <option value="home">Home (Assistance)</option>
              <option value="heart-handshake">Handshake (Support)</option>
              <option value="wrench">Wrench (Maintenance)</option>
            </Select>
            <Input
              label="Default Duration (min)"
              type="number"
              min={15}
              max={240}
              value={svcDuration}
              onChange={(e) => setSvcDuration(Number(e.target.value))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
            <input
              type="checkbox"
              checked={svcActive}
              onChange={(e) => setSvcActive(e.target.checked)}
              className="h-4 w-4 accent-navy-800"
            />
            Active & visible to residents
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="outline" fullWidth onClick={() => setSvcModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={savingSvc}>
              Save Service
            </Button>
          </div>
        </form>
      </Modal>

      <QrAccessModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </PageTransition>
  )
}
