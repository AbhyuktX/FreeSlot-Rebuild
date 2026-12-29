import { Badge, Card } from '../../components/ui/Card'
import { PageTransition } from '../../components/ui/Feedback'
import { useAdminSnapshot } from './AdminLayout'

export function AdminReportsPage() {
  const { reports } = useAdminSnapshot()
  const { metrics, serviceDemand, helperUtilization } = reports
  const maxDemand = Math.max(1, ...serviceDemand.map((s) => s.totalRequests))

  const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`)

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
          Operational Reports
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Real summaries computed strictly from live records ({reports.totalBookings} total
          booking{reports.totalBookings === 1 ? '' : 's'}). No mock statistics.
        </p>
      </div>

      {/* Rate Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-semibold text-slate-500">Completion Rate</p>
          <p className="text-3xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {fmtPct(reports.completionRatePercent)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.completedBookings} of {reports.totalBookings} bookings
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-slate-500">Cancellation Rate</p>
          <p className="text-3xl font-extrabold text-slate-700 tabular-nums mt-1">
            {fmtPct(reports.cancellationRatePercent)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{metrics.cancelledBookings} cancelled</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-slate-500">Expiry Rate</p>
          <p className="text-3xl font-extrabold text-amber-700 tabular-nums mt-1">
            {fmtPct(reports.expiryRatePercent)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{metrics.expiredBookings} expired</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-slate-500">Open Disputes</p>
          <p className="text-3xl font-extrabold text-rose-700 tabular-nums mt-1">
            {metrics.disputedBookings}
          </p>
          <p className="text-xs text-slate-500 mt-1">Pending admin review</p>
        </Card>
      </div>

      {/* Service Demand Breakdown */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-navy-900">Service Demand</h2>
          <p className="text-xs text-slate-500">
            Total booking requests per centrally managed service category.
          </p>
        </div>

        <div className="space-y-3">
          {serviceDemand.map((row) => (
            <div key={row.serviceId} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-navy-900">{row.serviceName}</span>
                <span className="text-xs text-slate-600 tabular-nums">
                  <strong className="text-navy-900">{row.totalRequests}</strong> total •{' '}
                  {row.completed} completed • {row.expired} expired • {row.cancelled} cancelled
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-navy-800 transition-all duration-300"
                  style={{ width: `${(row.totalRequests / maxDemand) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Helper Availability & Completed Activity */}
      <Card padding="none" className="overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-navy-900">Helper Availability & Activity</h2>
        </div>
        <table className="w-full text-left border-collapse min-w-[560px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3">Helper</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Availability</th>
              <th className="px-4 py-3 text-right">Active Jobs</th>
              <th className="px-5 py-3 text-right">Completed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {helperUtilization.map((h) => (
              <tr key={h.helperId}>
                <td className="px-5 py-3.5 font-semibold text-navy-900">{h.helperName}</td>
                <td className="px-4 py-3.5">
                  <Badge tone={h.isVerified ? 'free' : 'warning'}>
                    {h.isVerified ? 'Verified' : 'Pending'}
                  </Badge>
                </td>
                <td className="px-4 py-3.5">
                  <Badge tone={h.availability === 'free' ? 'free' : 'busy'} dot>
                    {h.availability === 'free' ? 'FREE' : 'BUSY'}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                  {h.activeCount}
                </td>
                <td className="px-5 py-3.5 text-right tabular-nums font-bold text-navy-900">
                  {h.completedCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </PageTransition>
  )
}
