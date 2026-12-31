import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconX } from '../../../components/icons'
import type { CoordinatorOption, LocationContact } from './types'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface ContactsEditorProps {
  value: LocationContact[]
  onChange: (next: LocationContact[]) => void
  coordinatorOptions: CoordinatorOption[]
}

const EMPTY_CONTACT: LocationContact = { name: '', phone: '', email: '', uid: null }

export function ContactsEditor({ value, onChange, coordinatorOptions }: ContactsEditorProps) {
  function updateAt(index: number, patch: Partial<LocationContact>) {
    onChange(value.map((c, i) => (i === index ? { ...c, ...patch } : c)))
  }

  function applyCoordinatorSelection(index: number, uid: string) {
    const picked = coordinatorOptions.find((c) => c.uid === uid)
    if (picked) {
      updateAt(index, { uid, name: picked.name, email: picked.email, phone: picked.phone ?? '' })
    } else {
      updateAt(index, { uid: null })
    }
  }

  function removeAt(index: number) {
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <legend className="px-1 text-sm font-medium text-slate-700 dark:text-slate-200">Contacts</legend>

      {value.map((contact, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
          <div className="flex items-center justify-between gap-2">
            {coordinatorOptions.length > 0 ? (
              <select
                value={contact.uid ?? ''}
                onChange={(e) => applyCoordinatorSelection(i, e.target.value)}
                className={`${inputClass} flex-1`}
              >
                <option value="">— type in manually —</option>
                {coordinatorOptions.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Contact {i + 1}</span>
            )}
            <button
              type="button"
              onClick={() => removeAt(i)}
              aria-label={`Remove contact ${i + 1}`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="sr-only">Name</span>
              <input
                required
                placeholder="Name"
                value={contact.name}
                onChange={(e) => updateAt(i, { name: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="sr-only">Phone</span>
              <input
                placeholder="Phone"
                value={contact.phone}
                onChange={(e) => updateAt(i, { phone: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="sr-only">Email</span>
              <input
                required
                type="email"
                placeholder="Email"
                value={contact.email}
                onChange={(e) => updateAt(i, { email: e.target.value })}
                className={inputClass}
              />
            </label>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() => onChange([...value, { ...EMPTY_CONTACT }])}
        className={buttonVariants('outline', 'sm', 'self-start')}
      >
        Add contact
      </button>
      {value.length === 0 && <p className="text-xs text-amber-600">At least one contact is recommended.</p>}
    </fieldset>
  )
}
