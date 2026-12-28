import { useTranslation } from '../../i18n/LanguageContext'
import { DAY_LABELS, formatTime } from '../../lib/hours'
import type { LocationService } from './queries'

export function ServiceSchedule({ services }: { services: LocationService[] }) {
  const { t } = useTranslation()
  if (services.length === 0) return null

  const recurring = services.filter((s) => s.dayOfWeek != null)
  const upcoming = services.filter((s) => s.dayOfWeek == null)

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">{upcoming.length > 0 ? t('serviceTimesAndEvents') : t('serviceTimes')}</h2>
      <div className="flex flex-col gap-2">
        {recurring.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-4 py-3 tenant-dark:border-slate-800"
          >
            <div className="min-w-0">
              <p className="font-medium">{s.title}</p>
              {s.description && <p className="text-sm text-slate-500 tenant-dark:text-slate-400">{s.description}</p>}
            </div>
            <div className="shrink-0 text-right text-sm text-slate-500 tenant-dark:text-slate-400">
              <p>{DAY_LABELS[s.dayOfWeek!]}</p>
              <p className="font-medium" style={{ color: 'var(--color-primary)' }}>
                {formatTime(s.time)}
              </p>
            </div>
          </div>
        ))}
        {upcoming.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-4 py-3 tenant-dark:border-slate-800"
          >
            <div className="min-w-0">
              <p className="font-medium">{s.title}</p>
              {s.description && <p className="text-sm text-slate-500 tenant-dark:text-slate-400">{s.description}</p>}
            </div>
            <div className="shrink-0 text-right text-sm text-slate-500 tenant-dark:text-slate-400">
              <p>{s.date}</p>
              <p className="font-medium" style={{ color: 'var(--color-primary)' }}>
                {formatTime(s.time)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
