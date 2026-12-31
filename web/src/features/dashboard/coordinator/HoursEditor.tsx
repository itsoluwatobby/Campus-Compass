import { DAY_LABELS, emptyWeeklyHours } from '../../../lib/hours'
import type { WeeklyHours } from '../../public/queries'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface HoursEditorProps {
  value: WeeklyHours | null
  onChange: (next: WeeklyHours | null) => void
}

export function HoursEditor({ value, onChange }: HoursEditorProps) {
  const enabled = value != null

  function updateDay(index: number, patch: Partial<WeeklyHours[number]>) {
    if (!value) return
    const next = value.map((d, i) => (i === index ? { ...d, ...patch } : d))
    onChange(next)
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <legend className="px-1 text-sm font-medium text-slate-700 dark:text-slate-200">Operating hours</legend>
      <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onChange(e.target.checked ? emptyWeeklyHours() : null)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
        />
        Show hours and an "open now" badge to visitors
      </label>

      {enabled && value && (
        <div className="flex flex-col gap-2">
          {DAY_LABELS.map((label, i) => (
            <div key={label} className="grid grid-cols-[5rem_1fr_auto_1fr] items-center gap-2 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{label}</span>
              {value[i].closed ? (
                <span className="col-span-3 text-slate-400">Closed</span>
              ) : (
                <>
                  <input
                    type="time"
                    value={value[i].open}
                    onChange={(e) => updateDay(i, { open: e.target.value })}
                    className={inputClass}
                  />
                  <span className="text-center text-slate-400">–</span>
                  <input
                    type="time"
                    value={value[i].close}
                    onChange={(e) => updateDay(i, { close: e.target.value })}
                    className={inputClass}
                  />
                </>
              )}
              <label className="col-span-4 -mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={value[i].closed}
                  onChange={(e) => updateDay(i, { closed: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
                />
                Closed this day
              </label>
            </div>
          ))}
        </div>
      )}
    </fieldset>
  )
}
