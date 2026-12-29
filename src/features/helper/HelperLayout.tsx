import { Briefcase, History, Home, Inbox, Languages, User } from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { AppShell } from '../../components/layout/AppShell'
import { DashboardSkeleton, ErrorState } from '../../components/ui/Feedback'
import type { HelperSnapshot } from '../../domain/types'
import { useI18n } from '../../i18n/I18nContext'
import { backend } from '../../services/backend'

const HelperContext = createContext<HelperSnapshot | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useHelperSnapshot(): HelperSnapshot {
  const ctx = useContext(HelperContext)
  if (!ctx) throw new Error('useHelperSnapshot must be used inside HelperLayout')
  return ctx
}

export function HelperLanguageSwitch() {
  const { language, setLanguage } = useI18n()
  const { session } = useAuth()

  const toggle = () => {
    const next = language === 'en' ? 'hi' : 'en'
    setLanguage(next)
    if (session) {
      backend.updatePreferredLanguage(session, next).catch(() => {})
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch language between English and Hindi"
      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-navy-900 transition-colors"
    >
      <Languages className="h-3.5 w-3.5 text-navy-700" />
      <span>{language === 'en' ? 'हिन्दी' : 'English'}</span>
    </button>
  )
}

export function HelperLayout() {
  const { session, signOut } = useAuth()
  const { t, setLanguage } = useI18n()
  const [snapshot, setSnapshot] = useState<HelperSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    return backend.subscribeHelperSnapshot(
      session,
      (data) => {
        setSnapshot(data)
        setError(null)
      },
      (err) => setError(err.message),
    )
  }, [session])

  // Sync saved language preference from helper profile once on load
  useEffect(() => {
    if (snapshot?.user.preferredLanguage) {
      setLanguage(snapshot.user.preferredLanguage)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot?.user.id])

  const offerCount = snapshot?.incomingOffers.length ?? 0
  const hasActive = Boolean(snapshot?.activeBooking)

  return (
    <AppShell
      societyName={snapshot?.society.name ?? 'Loading society...'}
      userName={snapshot?.user.name ?? 'Helper'}
      userSublabel={snapshot?.user.isVerified ? t('verified') : t('unverified')}
      roleLabel="Helper"
      headerExtra={<HelperLanguageSwitch />}
      onSignOut={signOut}
      navItems={[
        { to: '/helper', label: t('navHome'), icon: <Home className="h-5 w-5" />, end: true },
        {
          to: '/helper/requests',
          label: t('navRequests'),
          icon: <Inbox className="h-5 w-5" />,
          badgeCount: offerCount,
        },
        {
          to: '/helper/active',
          label: t('navActiveWork'),
          icon: <Briefcase className="h-5 w-5" />,
          badgeCount: hasActive ? 1 : 0,
        },
        { to: '/helper/history', label: t('navHistory'), icon: <History className="h-5 w-5" /> },
        { to: '/helper/profile', label: t('navProfile'), icon: <User className="h-5 w-5" /> },
      ]}
    >
      {error ? (
        <ErrorState description={error} onRetry={() => window.location.reload()} />
      ) : !snapshot ? (
        <DashboardSkeleton />
      ) : (
        <HelperContext.Provider value={snapshot}>
          <Outlet />
        </HelperContext.Provider>
      )}
    </AppShell>
  )
}
