import { Calendar, History } from 'lucide-react'
import { BookingStatusBadge } from '../../components/booking/BookingParts'
import { Card } from '../../components/ui/Card'
import { EmptyState, PageTransition } from '../../components/ui/Feedback'
import { formatDateLabel, formatTime } from '../../domain/time'
import { useI18n } from '../../i18n/I18nContext'
import { useHelperSnapshot } from './HelperLayout'

export function HelperHistoryPage() {
  const { society, history, services } = useHelperSnapshot()
  const { t, language } = useI18n()

  const getLocalizedServiceName = (serviceId: string, fallback: string) => {
    const found = services.find((s) => s.id === serviceId)
    if (!found) return fallback
    return language === 'hi' ? found.nameHi : found.name
  }

  return (
    <PageTransition className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
          {t('historyHeading')}
        </h1>
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title={t('noHistory')}
          description={t('noActiveWorkSub')}
        />
      ) : (
        <Card padding="none" className="divide-y divide-slate-100">
          {history.map((item) => (
            <div key={item.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-base font-bold text-navy-900">
                  {getLocalizedServiceName(item.serviceId, item.serviceNameSnapshot)}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>
                    {item.residentName} ({t('flatLabel')} {item.residentFlatNumber})
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDateLabel(item.serviceDate)} •{' '}
                    {formatTime(item.requestedTimeMs, society.timezone)}
                  </span>
                </p>
              </div>
              <BookingStatusBadge status={item.status} language={language} />
            </div>
          ))}
        </Card>
      )}
    </PageTransition>
  )
}
