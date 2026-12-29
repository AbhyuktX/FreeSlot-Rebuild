import { ShieldAlert } from 'lucide-react'
import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { DashboardSkeleton } from '../components/ui/Feedback'
import type { UserRole } from '../domain/types'
import { getHomePathForRole, useAuth } from './AuthContext'

export function RoleRedirect() {
  const { session, isLoading } = useAuth()
  if (isLoading) {
    return (
      <div className="min-h-[100svh] flex items-center justify-center p-6 bg-canvas">
        <div className="w-full max-w-md">
          <DashboardSkeleton />
        </div>
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  return <Navigate to={getHomePathForRole(session.role)} replace />
}

export function RequireRole({ role }: { role: UserRole }) {
  const { session, isLoading } = useAuth()
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="min-h-[100svh] flex items-center justify-center p-6 bg-canvas">
        <div className="w-full max-w-3xl">
          <DashboardSkeleton />
        </div>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  if (session.role !== role) {
    return (
      <div className="min-h-[100svh] flex items-center justify-center p-6 bg-canvas">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-7 text-center shadow-sm">
          <div className="h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-navy-900">Access Restricted</h1>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Your account does not have permission to view this workspace. Permissions are enforced
            by the FreeSlot backend.
          </p>
          <Button
            className="mt-5"
            fullWidth
            onClick={() => navigate(getHomePathForRole(session.role), { replace: true })}
          >
            Return to Your Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return <Outlet />
}
