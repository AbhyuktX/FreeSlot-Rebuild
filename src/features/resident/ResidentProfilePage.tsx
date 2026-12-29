import { Building2, LogOut, Phone, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { PageTransition } from '../../components/ui/Feedback'
import { useResidentSnapshot } from './ResidentLayout'

export function ResidentProfilePage() {
  const { society, user } = useResidentSnapshot()
  const { signOut } = useAuth()

  return (
    <PageTransition className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Profile</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Your society account is managed by your Society Admin.
        </p>
      </div>

      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-navy-800 text-white flex items-center justify-center text-xl font-bold shrink-0">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold text-navy-900">{user.name}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <Badge tone="navy">Resident</Badge>
              <Badge tone="free" dot>
                Active Account
              </Badge>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <Building2 className="h-4.5 w-4.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 w-28">Society</span>
            <span className="font-semibold text-navy-900">{society.name}</span>
          </div>
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <User className="h-4.5 w-4.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 w-28">Residence</span>
            <span className="font-semibold text-navy-900">
              Flat {user.flatNumber}, {user.block}
            </span>
          </div>
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <Phone className="h-4.5 w-4.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 w-28">Mobile</span>
            <span className="font-semibold text-navy-900">{user.phoneE164}</span>
          </div>
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
            <span className="text-slate-500 w-28">Account Control</span>
            <span className="text-slate-700">Managed by Society Admin</span>
          </div>
        </div>

        <div className="pt-2">
          <Button
            variant="outline"
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={signOut}
          >
            Sign Out
          </Button>
        </div>
      </Card>
    </PageTransition>
  )
}
