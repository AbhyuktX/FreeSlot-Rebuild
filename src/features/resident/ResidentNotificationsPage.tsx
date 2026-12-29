import { Bell, CheckCheck, Info, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { formatDateTime } from '../../domain/time'
import { backend } from '../../services/backend'
import { useResidentSnapshot } from './ResidentLayout'

export function ResidentNotificationsPage() {
  const { society, notifications } = useResidentSnapshot()
  const { session } = useAuth()
  const unreadCount = notifications.filter((n) => !n.read).length

  const iconFor = (kind: string) => {
    if (kind === 'success') return <CheckCircle2 className="h-5 w-5 text-emerald-600" />
    if (kind === 'warning') return <AlertTriangle className="h-5 w-5 text-amber-600" />
    if (kind === 'error') return <XCircle className="h-5 w-5 text-rose-600" />
    return <Info className="h-5 w-5 text-sky-600" />
  }

  return (
    <PageTransition className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Notifications</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time updates about your same-day booking requests.
          </p>
        </div>
        {unreadCount > 0 && session && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<CheckCheck className="h-4 w-4" />}
            onClick={() => backend.markAllNotificationsRead(session)}
          >
            Mark all read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="Updates on helper acceptances, completion requests, and expiries will appear here."
        />
      ) : (
        <Card padding="none" className="divide-y divide-slate-100">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => session && !n.read && backend.markNotificationRead(session, n.id)}
              className={`w-full text-left flex items-start gap-3.5 px-5 py-4 transition-colors ${
                n.read ? 'bg-white hover:bg-slate-50/70' : 'bg-navy-50/45 hover:bg-navy-50/75'
              }`}
            >
              <div className="mt-0.5 shrink-0">{iconFor(n.kind)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-navy-900">{n.title}</p>
                  {!n.read && <span className="h-2 w-2 rounded-full bg-navy-700 mt-1.5 shrink-0" />}
                </div>
                <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">{n.body}</p>
                <p className="text-xs text-slate-400 mt-1.5">
                  {formatDateTime(n.createdAt, society.timezone)}
                </p>
              </div>
            </button>
          ))}
        </Card>
      )}
    </PageTransition>
  )
}
