import { AnimatePresence, motion } from 'motion/react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { getHomePathForRole, useAuth } from '../../auth/AuthContext'
import { QrAccessModal } from '../../components/layout/QrAccessModal'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/FormFields'
import { DEMO_ACCOUNTS } from '../../domain/constants'
import { BackendError, type OtpChallengeResult } from '../../domain/types'
import { isDemoSimulationMode } from '../../services/backend'

type AuthTab = 'phone' | 'admin'

export function LoginPage() {
  const { session, isLoading, requestOtp, verifyOtp, signInAdmin } = useAuth()
  const navigate = useNavigate()

  const [tab, setTab] = useState<AuthTab>('phone')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [challenge, setChallenge] = useState<OtpChallengeResult | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDemoList, setShowDemoList] = useState(true)
  const [qrOpen, setQrOpen] = useState(false)

  if (!isLoading && session) {
    return <Navigate to={getHomePathForRole(session.role)} replace />
  }

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await requestOtp(phone)
      setChallenge(res)
      setOtp('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP right now.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (!challenge) return
    setError(null)
    setSubmitting(true)
    try {
      const nextSession = await verifyOtp(challenge.challengeId, otp)
      navigate(getHomePathForRole(nextSession.role), { replace: true })
    } catch (err) {
      if (err instanceof BackendError) {
        setError(err.message)
      } else {
        setError(err instanceof Error ? err.message : 'Verification failed.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleAdminSignIn = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const nextSession = await signInAdmin(email, password)
      navigate(getHomePathForRole(nextSession.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const quickFillPhone = (val: string) => {
    setTab('phone')
    setChallenge(null)
    setOtp('')
    setError(null)
    setPhone(val)
  }

  const quickFillAdmin = () => {
    setTab('admin')
    setError(null)
    setEmail(DEMO_ACCOUNTS.admin.email)
    setPassword(DEMO_ACCOUNTS.admin.password)
  }

  return (
    <div className="min-h-[100svh] bg-canvas flex flex-col">
      {/* Subtle Top Utility Bar */}
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-navy-800 flex items-center justify-center shadow-xs">
            <span className="h-3.5 w-3.5 rounded-full bg-emerald-400 ring-2 ring-emerald-400/30" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-navy-900">FreeSlot</span>
        </div>
        <div className="flex items-center gap-2">
          {isDemoSimulationMode && (
            <Badge tone="warning" dot>
              Demo Simulation Mode
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            leftIcon={<QrCode className="h-4 w-4" />}
            onClick={() => setQrOpen(true)}
          >
            <span className="hidden sm:inline">QR Access</span>
            <span className="sm:hidden">QR</span>
          </Button>
        </div>
      </div>

      {/* Main Split Content */}
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Left Value Panel */}
          <div className="lg:col-span-6 lg:pt-6 space-y-6">
            <div className="space-y-3">
              <Badge tone="navy" className="py-1 px-3">
                Greenwood Residency • Trusted Coordination
              </Badge>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-navy-900 leading-[1.12]">
                Verified society help, ready when you are.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-lg">
                Connect residents with society-verified domestic helpers through real-time{' '}
                <span className="font-semibold text-emerald-700">Free</span> /{' '}
                <span className="font-semibold text-orange-700">Busy</span> availability and
                consent-based same-day requests.
              </p>
            </div>

            <div className="hidden sm:grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3 max-w-lg">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Invite-only society access',
                  desc: 'Only your Society Admin provisions Resident and Helper accounts. Unknown numbers are rejected server-side.',
                },
                {
                  icon: Sparkles,
                  title: 'Live Free/Busy availability',
                  desc: 'Helpers stay in full control. Booking offers are sent simultaneously only to eligible Free helpers.',
                },
                {
                  icon: Users,
                  title: 'Privacy by default',
                  desc: 'Flat numbers and phone numbers are revealed only after backend-confirmed acceptance.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs"
                >
                  <div className="h-9 w-9 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center shrink-0">
                    <item.icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-navy-900">{item.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6 w-full max-w-lg lg:max-w-none mx-auto space-y-4">
            <Card padding="lg" className="rounded-3xl">
              {/* Role Auth Tabs */}
              <div
                role="tablist"
                aria-label="Sign in method"
                className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 border border-slate-200/70 mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'phone'}
                  onClick={() => {
                    setTab('phone')
                    setError(null)
                  }}
                  className={`flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold transition-all ${
                    tab === 'phone'
                      ? 'bg-white text-navy-900 shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Resident / Helper</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'admin'}
                  onClick={() => {
                    setTab('admin')
                    setError(null)
                  }}
                  className={`flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold transition-all ${
                    tab === 'admin'
                      ? 'bg-white text-navy-900 shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  <span>Society Admin</span>
                </button>
              </div>

              <AnimatePresence mode="wait">
                {tab === 'phone' ? (
                  <motion.div
                    key={challenge ? 'otp-verify' : 'otp-phone'}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                  >
                    {!challenge ? (
                      <form onSubmit={handleRequestOtp} className="space-y-4">
                        <div>
                          <h2 className="text-xl font-bold text-navy-900">Sign in with mobile OTP</h2>
                          <p className="text-sm text-slate-600 mt-1">
                            Enter the phone number registered by your Society Admin.
                          </p>
                        </div>

                        <Input
                          label="Registered mobile number"
                          type="tel"
                          placeholder="+91 98000 11001"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          autoComplete="tel"
                          required
                          hint="No self-registration: unprovisioned numbers cannot access FreeSlot."
                        />

                        {error && (
                          <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
                            <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-600" />
                            <span>{error}</span>
                          </div>
                        )}

                        <Button
                          type="submit"
                          size="lg"
                          fullWidth
                          loading={submitting}
                          rightIcon={<ArrowRight className="h-4.5 w-4.5" />}
                        >
                          Send OTP
                        </Button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="space-y-4">
                        <button
                          type="button"
                          onClick={() => {
                            setChallenge(null)
                            setError(null)
                          }}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900"
                        >
                          <ArrowLeft className="h-4 w-4" />
                          Change number
                        </button>

                        <div>
                          <h2 className="text-xl font-bold text-navy-900">Verify OTP code</h2>
                          <p className="text-sm text-slate-600 mt-1">
                            Enter the 6-digit code sent to{' '}
                            <span className="font-semibold text-navy-900">{challenge.phoneE164}</span>
                          </p>
                        </div>

                        {challenge.demoOtpCode && (
                          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                            <span className="flex items-center gap-2">
                              <KeyRound className="h-4 w-4 shrink-0 text-amber-700" />
                              <span>
                                <strong>Simulation OTP:</strong> Use code{' '}
                                <code className="font-bold bg-amber-100 px-1.5 py-0.5 rounded">
                                  {challenge.demoOtpCode}
                                </code>
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setOtp(challenge.demoOtpCode ?? '')}
                              className="font-bold underline text-amber-900 hover:text-amber-950 shrink-0"
                            >
                              Fill
                            </button>
                          </div>
                        )}

                        <Input
                          label="6-digit OTP"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="123456"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          autoComplete="one-time-code"
                          required
                        />

                        {error && (
                          <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
                            <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-600" />
                            <span>{error}</span>
                          </div>
                        )}

                        <Button
                          type="submit"
                          size="lg"
                          fullWidth
                          loading={submitting}
                          rightIcon={<CheckCircle2 className="h-4.5 w-4.5" />}
                        >
                          Verify & Authorize
                        </Button>
                      </form>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="admin-login"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                  >
                    <form onSubmit={handleAdminSignIn} className="space-y-4">
                      <div>
                        <h2 className="text-xl font-bold text-navy-900">Society Admin sign in</h2>
                        <p className="text-sm text-slate-600 mt-1">
                          Manage residents, verify helpers, and oversee society operations.
                        </p>
                      </div>

                      <Input
                        label="Admin email"
                        type="email"
                        placeholder="admin@greenwood.society"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                      />
                      <Input
                        label="Password"
                        type="password"
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                      />

                      {error && (
                        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
                          <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-600" />
                          <span>{error}</span>
                        </div>
                      )}

                      <Button
                        type="submit"
                        size="lg"
                        fullWidth
                        loading={submitting}
                        rightIcon={<ArrowRight className="h-4.5 w-4.5" />}
                      >
                        Sign in to Admin Dashboard
                      </Button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>

            {/* Honest Demonstration Accounts Helper (only in local simulation mode) */}
            {isDemoSimulationMode && (
              <Card padding="sm" className="rounded-2xl bg-white/90">
                <button
                  type="button"
                  onClick={() => setShowDemoList((v) => !v)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Controlled Demo Accounts (Simulation)
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Open multiple tabs to test Resident, Helper & Admin live together.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-navy-800">
                    {showDemoList ? 'Hide' : 'Show'}
                  </span>
                </button>

                {showDemoList && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-500 mb-1">Residents (OTP: 123456)</p>
                      <div className="flex flex-wrap gap-1.5">
                        {DEMO_ACCOUNTS.residents.map((r) => (
                          <button
                            key={r.phone}
                            type="button"
                            onClick={() => quickFillPhone(r.phone)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-navy-50 border border-slate-200 text-navy-900 font-medium transition-colors"
                          >
                            {r.label.split(' — ')[0]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="font-semibold text-slate-500 mb-1">Helpers (OTP: 123456)</p>
                      <div className="flex flex-wrap gap-1.5">
                        {DEMO_ACCOUNTS.helpers.map((h) => (
                          <button
                            key={h.phone}
                            type="button"
                            onClick={() => quickFillPhone(h.phone)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200 text-emerald-950 font-medium transition-colors"
                          >
                            {h.label.split(' — ')[0]}
                            {h.label.includes('Pending') ? ' (Unverified)' : ''}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={quickFillAdmin}
                        className="px-2.5 py-1.5 rounded-lg bg-navy-50 hover:bg-navy-100 border border-navy-100 text-navy-900 font-semibold transition-colors"
                      >
                        Admin: {DEMO_ACCOUNTS.admin.email}
                      </button>
                      <button
                        type="button"
                        onClick={() => quickFillPhone(DEMO_ACCOUNTS.unknownPhone)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-medium transition-colors"
                      >
                        Test Unknown Phone
                      </button>
                      <button
                        type="button"
                        onClick={() => quickFillPhone(DEMO_ACCOUNTS.inactivePhone)}
                        className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 font-medium transition-colors"
                      >
                        Test Inactive Account
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            )}
          </div>
        </div>
      </div>

      <QrAccessModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  )
}
