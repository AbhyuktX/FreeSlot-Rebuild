import { LogOut, QrCode, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { isDemoSimulationMode } from '../../services/backend'
import { Badge } from '../ui/Card'
import { QrAccessModal } from './QrAccessModal'

export interface NavItem {
  to: string
  label: string
  icon: ReactNode
  badgeCount?: number
  end?: boolean
}

interface AppShellProps {
  societyName: string
  userName: string
  userSublabel: string
  roleLabel: string
  navItems: NavItem[]
  headerExtra?: ReactNode
  onSignOut: () => void
  children: ReactNode
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="h-9 w-9 rounded-xl bg-navy-800 flex items-center justify-center shadow-xs shrink-0">
        <span className="relative flex h-3.5 w-3.5">
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-400 ring-2 ring-emerald-400/30" />
        </span>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="text-lg font-extrabold tracking-tight text-navy-900">FreeSlot</span>
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Verified Society Help
          </span>
        </div>
      )}
    </div>
  )
}

export function AppShell({
  societyName,
  userName,
  userSublabel,
  roleLabel,
  navItems,
  headerExtra,
  onSignOut,
  children,
}: AppShellProps) {
  const [qrOpen, setQrOpen] = useState(false)

  return (
    <div className="min-h-[100svh] flex bg-canvas text-navy-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-[100svh] bg-white border-r border-slate-200/90 px-4 py-5">
        <BrandLogo />

        <div className="mt-5 px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>{roleLabel}</span>
          </div>
          <p className="text-sm font-bold text-navy-900 mt-0.5 truncate">{societyName}</p>
        </div>

        <nav className="mt-5 flex-1 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-navy-800 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="pt-4 border-t border-slate-200/80 space-y-3">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-navy-900 transition-colors"
          >
            <QrCode className="h-4 w-4" />
            <span>QR Code Access</span>
          </button>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy-900 truncate">{userName}</p>
              <p className="text-xs text-slate-500 truncate">{userSublabel}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <BrandLogo compact />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy-900 truncate lg:hidden">{societyName}</p>
              <div className="flex items-center gap-2">
                <span className="hidden lg:inline text-sm font-semibold text-slate-600">
                  {roleLabel} Workspace
                </span>
                {isDemoSimulationMode && (
                  <Badge tone="warning" dot className="text-[11px]">
                    Demo Simulation
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              aria-label="Open QR code access"
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <QrCode className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-4 py-5 lg:px-8 lg:py-7 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-1.5 pt-1.5 pb-safe"
      >
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${Math.min(navItems.length, 6)}, minmax(0, 1fr))` }}
        >
          {navItems.slice(0, 6).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-navy-800 bg-navy-50' : 'text-slate-500 hover:text-navy-900'
                }`
              }
            >
              <span className="relative">
                {item.icon}
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full leading-tight">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <QrAccessModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  )
}
