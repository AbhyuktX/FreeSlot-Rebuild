import { Bell, CalendarCheck2, Home, User } from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { AppShell } from '../../components/layout/AppShell'
import { DashboardSkeleton, ErrorState } from '../../components/ui/Feedback'
import type { ResidentSnapshot } from '../../domain/types'
import { backend } from '../../services/backend'

const ResidentContext = createContext<ResidentSnapshot | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useResidentSnapshot(): ResidentSnapshot {
  const ctx = useContext(ResidentContext)
  if (!ctx) throw new Error('useResidentSnapshot must be used inside ResidentLayout')
  return ctx
}

export function ResidentLayout() {
  const { session, signOut } = useAuth()
  const [snapshot, setSnapshot] = useState<ResidentSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    return backend.subscribeResidentSnapshot(
      session,
      (data) => {
        setSnapshot(data)
        setError(null)
      },
      (err) => setError(err.message),
    )
  }, [session])

  const unreadCount = snapshot?.notifications.filter((n) => !n.read).length ?? 0

  return (
    <AppShell
      societyName={snapshot?.society.name ?? 'Loading society...'}
      userName={snapshot?.user.name ?? 'Resident'}
      userSublabel={snapshot ? `Flat ${snapshot.user.flatNumber} • ${snapshot.user.block}` : ''}
      roleLabel="Resident"
      onSignOut={signOut}
      navItems={[
        { to: '/resident', label: 'Home', icon: <Home className="h-5 w-5" />, end: true },
        {
          to: '/resident/bookings',
          label: 'Bookings',
          icon: <CalendarCheck2 className="h-5 w-5" />,
        },
        {
          to: '/resident/notifications',
          label: 'Alerts',
          icon: <Bell className="h-5 w-5" />,
          badgeCount: unreadCount,
        },
        { to: '/resident/profile', label: 'Profile', icon: <User className="h-5 w-5" /> },
      ]}
    >
      {error ? (
        <ErrorState description={error} onRetry={() => window.location.reload()} />
      ) : !snapshot ? (
        <DashboardSkeleton />
      ) : (
        <ResidentContext.Provider value={snapshot}>
          <Outlet />
        </ResidentContext.Provider>
      )}
    </AppShell>
  )
}
