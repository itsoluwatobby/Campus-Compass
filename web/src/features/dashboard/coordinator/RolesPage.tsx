import { onSnapshot, query, collection, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconShield } from '../../../components/icons'
import { invitesCreate, rolesRevoke } from '../../../firebase/callables'
import { db } from '../../../firebase/client'
import { useLocationOptions } from './useLocationOptions'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface CoordinatorEntry {
  id: string
  email: string
  displayName?: string
  locationIds: string[]
  isAssistant: boolean
  status: 'active' | 'disabled'
}

// RolesPage is only ever reached by a Global Coordinator (route-guarded), so this always resolves
// the full cross-branch location list, never the claims-scoped "my own locations" branch.
export function RolesPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const locations = useLocationOptions(tenantId, true, [])

  const [coordinators, setCoordinators] = useState<CoordinatorEntry[]>([])
  const [email, setEmail] = useState('')
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([])
  const [isAssistant, setIsAssistant] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'users'), where('tenantId', '==', tenantId), where('role', '==', 'locationCoordinator')),
      (snap) => setCoordinators(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoordinatorEntry, 'id'>) }))),
    )
  }, [tenantId])

  function toggleLocation(id: string) {
    setSelectedLocationIds((prev) => (prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]))
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (selectedLocationIds.length === 0) {
      setError('Pick at least one location.')
      return
    }
    setSending(true)
    setError(null)
    setSent(false)
    try {
      await invitesCreate({
        email,
        role: 'locationCoordinator',
        tenantId,
        locationIds: selectedLocationIds,
        isAssistant,
      })
      setEmail('')
      setSelectedLocationIds([])
      setIsAssistant(false)
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invite.')
    } finally {
      setSending(false)
    }
  }

  async function revoke(uid: string) {
    await rolesRevoke({ uid })
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Location coordinators</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Invite staff and scope them to specific locations.</p>
      </div>

      <Card as="form" onSubmit={handleInvite} className="flex max-w-lg flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Email
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">Locations</legend>
          {locations.map((l) => (
            <label key={l.id} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={selectedLocationIds.includes(l.id)}
                onChange={() => toggleLocation(l.id)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
              />
              {l.name} <span className="text-slate-400">({l.branchName})</span>
            </label>
          ))}
          {locations.length === 0 && <p className="text-sm text-slate-400">Create a location first.</p>}
        </fieldset>

        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isAssistant}
            onChange={(e) => setIsAssistant(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
          />
          Assistant personnel
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {sent && <p className="text-sm text-emerald-600">Invite sent.</p>}

        <button type="submit" disabled={sending} className={buttonVariants('primary', 'md', 'self-start')}>
          {sending ? 'Sending…' : 'Send invite'}
        </button>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Current location coordinators</h2>
        {coordinators.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 py-10 text-center text-slate-400">
            <IconShield className="h-7 w-7" />
            No location coordinators yet.
          </Card>
        ) : (
          <Card className="flex flex-col divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {coordinators.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div>
                  <span className="font-medium text-slate-900 dark:text-white">{c.displayName ?? c.email}</span>{' '}
                  <span className="text-slate-500 dark:text-slate-400">
                    · {c.locationIds.map((id) => locations.find((l) => l.id === id)?.name ?? id).join(', ')}
                    {c.isAssistant ? ' · assistant' : ''}
                    {c.status === 'disabled' ? ' · revoked' : ''}
                  </span>
                </div>
                {c.status !== 'disabled' && (
                  <button type="button" onClick={() => revoke(c.id)} className={buttonVariants('danger', 'sm')}>
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  )
}
