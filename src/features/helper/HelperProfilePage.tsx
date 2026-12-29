import { Building2, Languages, LogOut, Phone, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { Button } from '../../components/ui/Button'
import { Badge, Card } from '../../components/ui/Card'
import { PageTransition } from '../../components/ui/Feedback'
import { useI18n } from '../../i18n/I18nContext'
import { backend } from '../../services/backend'
import { useHelperSnapshot } from './HelperLayout'

export function HelperProfilePage() {
  const { society, user, services } = useHelperSnapshot()
  const { session, signOut } = useAuth()
  const { t, language, setLanguage } = useI18n()

  const assignedServices = services.filter((s) => user.serviceIds.includes(s.id))

  const chooseLang = (next: 'en' | 'hi') => {
    setLanguage(next)
    if (session) backend.updatePreferredLanguage(session, next).catch(() => {})
  }

  return (
    <PageTransition className="space-y-5 max-w-2xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
        {t('profileHeading')}
      </h1>

      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-navy-800 text-white flex items-center justify-center text-xl font-bold shrink-0">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold text-navy-900">{user.name}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <Badge tone={user.isVerified ? 'free' : 'warning'} dot>
                {user.isVerified ? t('verified') : t('unverified')}
              </Badge>
              <Badge tone={user.availability === 'free' ? 'free' : 'busy'}>
                {user.availability === 'free' ? t('free') : t('busy')}
              </Badge>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <Building2 className="h-4.5 w-4.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 w-28">{t('societyLabel')}</span>
            <span className="font-semibold text-navy-900">{society.name}</span>
          </div>
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <Phone className="h-4.5 w-4.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 w-28">{t('phoneLabel')}</span>
            <span className="font-semibold text-navy-900">{user.phoneE164}</span>
          </div>
          <div className="py-3.5 flex items-start gap-3 text-sm">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-slate-500 w-28 shrink-0">{t('servicesOffered')}</span>
            <div className="flex flex-wrap gap-1.5">
              {assignedServices.map((s) => (
                <Badge key={s.id} tone="navy">
                  {language === 'hi' ? s.nameHi : s.name}
                </Badge>
              ))}
            </div>
          </div>
          <div className="py-3.5 flex items-center gap-3 text-sm">
            <Languages className="h-4.5 w-4.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 w-28">{t('languageLabel')}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => chooseLang('en')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  language === 'en'
                    ? 'bg-navy-800 text-white border-navy-800'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => chooseLang('hi')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  language === 'hi'
                    ? 'bg-navy-800 text-white border-navy-800'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>

        <Button variant="outline" leftIcon={<LogOut className="h-4 w-4" />} onClick={signOut}>
          {t('signOut')}
        </Button>
      </Card>
    </PageTransition>
  )
}
