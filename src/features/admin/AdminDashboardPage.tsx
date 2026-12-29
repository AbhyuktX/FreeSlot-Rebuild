import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { BookingStatusBadge } from '../../components/booking/BookingParts'
import { Badge, Card } from '../../components/ui/Card'
import { PageTransition } from '../../components/ui/Feedback'
import { formatDateTime } from '../../domain/time'
import { useAdminSnapshot } from './AdminLayout'

export function AdminDashboardPage() {
  const { society, metrics, helpers, bookings, auditLog } = useAdminSnapshot()
  const unverifiedHelpers = helpers.filter((h) => h.status === 'active' && !h.isVerified)

  const statCards = [
    { label: 'Total Residents', value: metrics.totalResidents, sub: `${metrics.activeResidents} active`, tone: 'navy' as const },
    { label: 'Total Helpers', value: metrics.totalHelpers, sub: `${metrics.verifiedHelpers} verified`, tone: 'navy' as const },
    { label: 'Currently Free', value: metrics.freeHelpers, sub: 'Verified & available', tone: 'free' as const },
    { label: 'Currently Busy', value: metrics.busyHelpers, sub: 'Unavailable / assigned', tone: 'busy' as const },
    { label: 'Active Bookings', value: metrics.activeBookings, sub: `${metrics.completionPendingBookings} awaiting confirm`, tone: 'info' as const },
    { label: 'Pending Requests', value: metrics.pendingRequests, sub: 'Waiting for acceptance', tone: 'warning' as const },
    { label: 'Completed', value: metrics.completedBookings, sub: 'Resident confirmed', tone: 'free' as const },
    { label: 'Reported Issues', value: metrics.disputedBookings, sub: 'Pending admin review', tone: metrics.disputedBookings > 0 ? ('danger' as const) : ('neutral' as const) },
  ]

  const valueColor = {
    navy: 'text-navy-900',
    free: 'text-emerald-700',
    busy: 'text-orange-700',
    info: 'text-sky-700',
    warning: 'text-amber-700',
    danger: 'text-rose-700',
    neutral: 'text-slate-700',
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {society.name} • {society.timezone}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy-900 mt-0.5">
            Operations Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Live metrics computed directly from society records.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full self-start sm:self-auto">
          <Activity className="h-3.5 w-3.5" /> Live Snapshot
        </div>
      </div>

      {/* Actionable Alerts */}
      {(metrics.disputedBookings > 0 || unverifiedHelpers.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {metrics.disputedBookings > 0 && (
            <Link to="/admin/bookings">
              <Card
                interactive
                className="border-rose-200 bg-rose-50/60 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-rose-950">
                      {metrics.disputedBookings} Disputed Booking
                      {metrics.disputedBookings === 1 ? '' : 's'}
                    </p>
                    <p className="text-xs text-rose-800/80 mt-0.5">
                      Review reported issue(s) and record resolution.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4.5 w-4.5 text-rose-700 shrink-0" />
              </Card>
            </Link>
          )}
          {unverifiedHelpers.length > 0 && (
            <Link to="/admin/helpers">
              <Card
                interactive
                className="border-amber-200 bg-amber-50/60 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-amber-950">
                      {unverifiedHelpers.length} Helper{unverifiedHelpers.length === 1 ? '' : 's'}{' '}
                      Awaiting Verification
                    </p>
                    <p className="text-xs text-amber-900/80 mt-0.5">
                      Helpers cannot receive offers or toggle Free until verified.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4.5 w-4.5 text-amber-800 shrink-0" />
              </Card>
            </Link>
          )}
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((s) => (
          <Card key={s.label} padding="md">
            <p className="text-xs font-semibold text-slate-500">{s.label}</p>
            <p className={`text-3xl font-extrabold tabular-nums mt-1.5 ${valueColor[s.tone]}`}>
              {s.value}
            </p>
            <p className="text-xs text-slate-500 mt-1">{s.sub}</p>
          </Card>
        ))}
      </div>

      {/* Bottom Two Columns: Recent Bookings + Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900">Recent Bookings</h2>
            <Link
              to="/admin/bookings"
              className="text-sm font-semibold text-navy-800 hover:underline inline-flex items-center gap-1"
            >
              Manage all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <Card padding="none" className="divide-y divide-slate-100">
            {bookings.slice(0, 6).map((b) => (
              <div key={b.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-navy-900 truncate">
                    {b.serviceNameSnapshot}{' '}
                    <span className="font-normal text-slate-500">
                      • {b.residentNameSnapshot} ({b.residentFlatNumber})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(b.createdAt, society.timezone)}
                    </span>
                    {b.assignedHelperNameSnapshot && (
                      <span>→ {b.assignedHelperNameSnapshot}</span>
                    )}
                  </p>
                </div>
                <BookingStatusBadge status={b.status} />
              </div>
            ))}
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-base font-bold text-navy-900">Recent Audit Activity</h2>
          <Card padding="none" className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {auditLog.slice(0, 10).map((entry) => (
              <div key={entry.id} className="px-4 py-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="navy" className="text-[10px] py-0 px-2">
                    {entry.action}
                  </Badge>
                  <span className="text-slate-400">
                    {formatDateTime(entry.createdAt, society.timezone)}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">{entry.summary}</p>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/admin/residents">
          <Card interactive className="flex items-center gap-3">
            <Users className="h-5 w-5 text-navy-700" />
            <div>
              <p className="text-sm font-bold text-navy-900">Manage Residents</p>
              <p className="text-xs text-slate-500">Provision & update resident accounts</p>
            </div>
          </Card>
        </Link>
        <Link to="/admin/helpers">
          <Card interactive className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
            <div>
              <p className="text-sm font-bold text-navy-900">Verify Helpers</p>
              <p className="text-xs text-slate-500">Approve profiles & assign services</p>
            </div>
          </Card>
        </Link>
        <Link to="/admin/reports">
          <Card interactive className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-sky-700" />
            <div>
              <p className="text-sm font-bold text-navy-900">Operational Reports</p>
              <p className="text-xs text-slate-500">Demand, completion & expiry rates</p>
            </div>
          </Card>
        </Link>
      </div>
    </PageTransition>
  )
}
