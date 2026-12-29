import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { AppShell } from '../../components/layout/AppShell'
import { DashboardSkeleton, ErrorState } from '../../components/ui/Feedback'
import type { AdminSnapshot } from '../../domain/types'
import { backend } from '../../services/backend'

const AdminContext = createContext<AdminSnapshot | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminSnapshot(): AdminSnapshot {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error('useAdminSnapshot must be used inside AdminLayout')
  return ctx
}

export function AdminLayout() {
  const { session, signOut } = useAuth()
  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    return backend.subscribeAdminSnapshot(
      session,
      (data) => {
        setSnapshot(data)
        setError(null)
      },
      (err) => setError(err.message),
    )
  }, [session])

  const disputeCount = snapshot?.metrics.disputedBookings ?? 0
  const unverifiedCount = snapshot
    ? snapshot.helpers.filter((h) => h.status === 'active' && !h.isVerified).length
    : 0

  return (
    <AppShell
      societyName={snapshot?.society.name ?? 'Loading society...'}
      userName={snapshot?.user.name ?? 'Admin'}
      userSublabel={snapshot?.user.title ?? 'Society Admin'}
      roleLabel="Society Admin"
      onSignOut={signOut}
      navItems={[
        {
          to: '/admin',
          label: 'Dashboard',
          icon: <LayoutDashboard className="h-5 w-5" />,
          end: true,
        },
        { to: '/admin/residents', label: 'Residents', icon: <Users className="h-5 w-5" /> },
        {
          to: '/admin/helpers',
          label: 'Helpers',
          icon: <ShieldCheck className="h-5 w-5" />,
          badgeCount: unverifiedCount,
        },
        {
          to: '/admin/bookings',
          label: 'Bookings',
          icon: <ClipboardList className="h-5 w-5" />,
          badgeCount: disputeCount,
        },
        { to: '/admin/reports', label: 'Reports', icon: <BarChart3 className="h-5 w-5" /> },
        { to: '/admin/settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
      ]}
    >
      {error ? (
        <ErrorState description={error} onRetry={() => window.location.reload()} />
      ) : !snapshot ? (
        <DashboardSkeleton />
      ) : (
        <AdminContext.Provider value={snapshot}>
          <Outlet />
        </AdminContext.Provider>
      )}
    </AppShell>
  )
}
