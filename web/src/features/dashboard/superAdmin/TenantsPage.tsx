import { collection, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconGrid, IconSearch } from '../../../components/icons'
import { invitesCreate, tenantsCreate, tenantsSetBlocked, tenantsSetVisibility } from '../../../firebase/callables'
import { db } from '../../../firebase/client'

interface Tenant {
  id: string
  slug: string
  name: string
  status: 'active' | 'blocked'
  visibility: 'public' | 'hidden'
}

function Badge({ tone, children }: { tone: 'green' | 'red' | 'blue' | 'slate'; children: React.ReactNode }) {
  const tones = {
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    blue: 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

export function TenantsPage() {
  const { sendInviteNotification } = useAuth()
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [newSlug, setNewSlug] = useState('')
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [inviteEmails, setInviteEmails] = useState<Record<string, string>>({})
  const [invited, setInvited] = useState<string | null>(null)
  const [invitedKind, setInvitedKind] = useState<'invited' | 'updated' | null>(null)
  const [inviteWarning, setInviteWarning] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    const q = query(collection(db, 'tenants'), orderBy('name'))
    return onSnapshot(q, (snap) => {
      setTenants(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tenant, 'id'>) })))
    })
  }, [])

  async function toggleBlocked(tenant: Tenant) {
    setBusyId(tenant.id)
    setError(null)
    try {
      await tenantsSetBlocked({
        tenantId: tenant.id,
        status: tenant.status === 'active' ? 'blocked' : 'active',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update tenant status.')
    } finally {
      setBusyId(null)
    }
  }

  async function toggleVisibility(tenant: Tenant) {
    setBusyId(tenant.id)
    setError(null)
    try {
      await tenantsSetVisibility({
        tenantId: tenant.id,
        visibility: tenant.visibility === 'public' ? 'hidden' : 'public',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update tenant visibility.')
    } finally {
      setBusyId(null)
    }
  }

  async function inviteGlobalCoordinator(tenantId: string) {
    const email = inviteEmails[tenantId]?.trim()
    if (!email) return
    setBusyId(tenantId)
    setError(null)
    setInvited(null)
    setInviteWarning(null)
    try {
      const { data } = await invitesCreate({ email, role: 'globalCoordinator', tenantId, locationIds: [], isAssistant: false })
      if (!data.appliedImmediately) {
        try {
          await sendInviteNotification(email)
        } catch (err) {
          setInviteWarning(
            `Invite saved, but the sign-in email couldn't be sent (${err instanceof Error ? err.message : 'unknown error'}). Let ${email} know to visit the sign-in page directly, or try again.`,
          )
        }
      }
      setInviteEmails({ ...inviteEmails, [tenantId]: '' })
      setInvited(tenantId)
      setInvitedKind(data.appliedImmediately ? 'updated' : 'invited')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invite.')
    } finally {
      setBusyId(null)
    }
  }

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return tenants
    return tenants.filter((t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
  }, [tenants, search])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    setError(null)
    try {
      await tenantsCreate({ slug: newSlug, name: newName })
      setNewSlug('')
      setNewName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create tenant.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Tenants</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Every organization on the platform.</p>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200">Create a new tenant</h2>
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Slug
            <input
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <button type="submit" disabled={creating} className={buttonVariants('primary', 'md')}>
            {creating ? 'Creating…' : 'Create tenant'}
          </button>
        </form>
      </Card>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {tenants.length > 0 && (
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search tenants</span>
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or slug…"
            className="w-full rounded-full border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900"
          />
        </label>
      )}

      {tenants.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconGrid className="h-8 w-8" />
          No tenants yet — create the first one above.
        </Card>
      ) : filteredTenants.length === 0 ? (
        <Card className="py-12 text-center text-slate-400">No tenants match your search.</Card>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredTenants.map((tenant) => (
            <Card key={tenant.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{tenant.name}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">/t/{tenant.slug}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={tenant.status === 'active' ? 'green' : 'red'}>{tenant.status}</Badge>
                  <Badge tone={tenant.visibility === 'public' ? 'blue' : 'slate'}>{tenant.visibility}</Badge>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busyId === tenant.id}
                  onClick={() => toggleBlocked(tenant)}
                  className={buttonVariants('outline', 'sm')}
                >
                  {tenant.status === 'active' ? 'Block' : 'Unblock'}
                </button>
                <button
                  type="button"
                  disabled={busyId === tenant.id}
                  onClick={() => toggleVisibility(tenant)}
                  className={buttonVariants('outline', 'sm')}
                >
                  {tenant.visibility === 'public' ? 'Hide' : 'Publish'}
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    inviteGlobalCoordinator(tenant.id)
                  }}
                  className="ml-auto flex items-center gap-2"
                >
                  <input
                    required
                    type="email"
                    aria-label={`Invite a Global Coordinator for ${tenant.name}`}
                    placeholder="coordinator@email.com"
                    value={inviteEmails[tenant.id] ?? ''}
                    onChange={(e) => setInviteEmails({ ...inviteEmails, [tenant.id]: e.target.value })}
                    className="w-48 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button type="submit" disabled={busyId === tenant.id} className={buttonVariants('secondary', 'sm')}>
                    Invite coordinator
                  </button>
                </form>
              </div>
              {invited === tenant.id && invitedKind === 'invited' && !inviteWarning && (
                <p className="mt-2 text-xs text-emerald-600">Invite sent — they'll get a sign-in email shortly.</p>
              )}
              {invited === tenant.id && invitedKind === 'updated' && (
                <p className="mt-2 text-xs text-emerald-600">This email already had an account — their access was updated immediately.</p>
              )}
              {invited === tenant.id && inviteWarning && <p className="mt-2 text-xs text-amber-600">{inviteWarning}</p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
