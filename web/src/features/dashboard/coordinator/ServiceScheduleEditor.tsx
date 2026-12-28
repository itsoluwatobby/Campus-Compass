import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconX } from '../../../components/icons'
import { db } from '../../../firebase/client'
import { DAY_LABELS, formatTime } from '../../../lib/hours'
import type { LocationService } from './types'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface ServiceScheduleEditorProps {
  tenantId: string
  branchId: string
  locationId: string
  tenant: { visibility: 'public' | 'hidden'; status: 'active' | 'blocked' }
}

export function ServiceScheduleEditor({ tenantId, branchId, locationId, tenant }: ServiceScheduleEditorProps) {
  const [services, setServices] = useState<LocationService[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState<'recurring' | 'one-time'>('recurring')
  const [dayOfWeek, setDayOfWeek] = useState(0)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('09:00')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'services')),
      (snap) => {
        setServices(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LocationService, 'id'>) })))
      },
    )
  }, [tenantId, branchId, locationId])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    if (kind === 'one-time' && !date) {
      setError('Pick a date for a one-time event.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await setDoc(doc(collection(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'services')), {
        tenantId,
        locationId,
        tenantVisibility: tenant.visibility,
        tenantStatus: tenant.status,
        title: title.trim(),
        description: description.trim() || null,
        dayOfWeek: kind === 'recurring' ? dayOfWeek : null,
        date: kind === 'one-time' ? date : null,
        time,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      setTitle('')
      setDescription('')
      setDate('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add service.')
    } finally {
      setSaving(false)
    }
  }

  async function remove(serviceId: string) {
    await deleteDoc(doc(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'services', serviceId))
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <legend className="px-1 text-sm font-medium text-slate-700 dark:text-slate-200">Service times &amp; events</legend>

      {services.length > 0 && (
        <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
          {services.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900 dark:text-white">{s.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {s.dayOfWeek != null ? DAY_LABELS[s.dayOfWeek] : s.date} · {formatTime(s.time)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(s.id)}
                aria-label={`Remove ${s.title}`}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <IconX className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sunday Worship Service"
            className={inputClass}
          />
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={inputClass}>
            <option value="recurring">Weekly, recurring</option>
            <option value="one-time">One-time event</option>
          </select>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {kind === 'recurring' ? (
            <select value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))} className={inputClass}>
              {DAY_LABELS.map((label, i) => (
                <option key={label} value={i}>
                  {label}
                </option>
              ))}
            </select>
          ) : (
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          )}
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
        </div>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className={inputClass}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="button" onClick={handleAdd} disabled={saving} className={buttonVariants('outline', 'sm', 'self-start')}>
          {saving ? 'Adding…' : 'Add to schedule'}
        </button>
      </div>
    </fieldset>
  )
}
