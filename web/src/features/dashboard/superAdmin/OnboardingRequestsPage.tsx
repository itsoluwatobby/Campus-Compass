import { collection, doc, getDoc, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconInbox, IconMail, IconPhone, IconSearch } from '../../../components/icons'
import { invitesCreate, tenantsCreate } from '../../../firebase/callables'
import { db } from '../../../firebase/client'

type OnboardingStatus = 'pending' | 'reviewed' | 'dismissed'

interface OnboardingRequest {
  id: string // == email
  organizationName: string
  email: string
  contactName: string | null
  phone: string | null
  message: string | null
  status: OnboardingStatus
  tenantId?: string
  submittedAt: { toDate(): Date } | null
}

const STATUS_TONE: Record<OnboardingStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  reviewed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  dismissed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'org'
}

function isSlugTakenError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === 'functions/already-exists'
}

export function OnboardingRequestsPage() {
  const { sendInviteNotification } = useAuth()
  const [requests, setRequests] = useState<OnboardingRequest[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionWarning, setActionWarning] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)

  useEffect(() => {
    const q = query(collection(db, 'onboardingRequests'), orderBy('submittedAt', 'desc'))
    return onSnapshot(q, (snap) => {
      setRequests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OnboardingRequest, 'id'>) })))
    })
  }, [])

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return requests
    return requests.filter((r) => r.organizationName.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
  }, [requests, search])

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function setStatus(id: string, status: OnboardingStatus) {
    setBusyId(id)
    try {
      await updateDoc(doc(db, 'onboardingRequests', id), { status })
    } finally {
      setBusyId(null)
    }
  }

  async function dismissSelected() {
    if (selected.size === 0) return
    if (!window.confirm(`Dismiss ${selected.size} selected request${selected.size === 1 ? '' : 's'}?`)) return
    setBulkBusy(true)
    try {
      await Promise.all(Array.from(selected).map((id) => updateDoc(doc(db, 'onboardingRequests', id), { status: 'dismissed' })))
      setSelected(new Set())
    } finally {
      setBulkBusy(false)
    }
  }

  async function createTenantFor(organizationName: string): Promise<string> {
    const baseSlug = slugify(organizationName)
    try {
      const { data } = await tenantsCreate({ slug: baseSlug, name: organizationName })
      return data.tenantId
    } catch (err) {
      if (!isSlugTakenError(err)) throw err
      const { data } = await tenantsCreate({ slug: `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`, name: organizationName })
      return data.tenantId
    }
  }

  // Accepting creates (or reuses, if this request was accepted once before) a tenant and invites
  // the submitted email as its Global Coordinator — the same invite path RolesPage/TenantsPage use,
  // so the requester actually gets notified by email instead of the status label silently flipping.
  async function acceptRequest(r: OnboardingRequest) {
    setBusyId(r.id)
    setActionError(null)
    setActionWarning(null)
    try {
      // Re-read the request fresh rather than trusting `r` (a possibly-stale snapshot from the
      // live listener) — narrows the window where two near-simultaneous Accept clicks (two tabs,
      // or two admins) could both see no tenantId locally and each create a separate tenant for
      // the same organization.
      const freshSnap = await getDoc(doc(db, 'onboardingRequests', r.id))
      const existingTenantId = freshSnap.data()?.tenantId as string | undefined
      const tenantId = existingTenantId ?? (await createTenantFor(r.organizationName))
      await invitesCreate({ email: r.email, role: 'globalCoordinator', tenantId, locationIds: [], isAssistant: false })
      try {
        await sendInviteNotification(r.email)
      } catch (err) {
        setActionWarning(
          `Accepted, but the invite email couldn't be sent (${err instanceof Error ? err.message : 'unknown error'}). Let ${r.email} know to visit the sign-in page directly.`,
        )
      }
      await updateDoc(doc(db, 'onboardingRequests', r.id), { status: 'reviewed', tenantId })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to accept this request.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Onboarding requests</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Organizations that asked to be listed, via the public "List your organization" form.
        </p>
      </div>

      {actionError && <p className="text-sm text-red-600">{actionError}</p>}
      {actionWarning && <p className="text-sm text-amber-600">{actionWarning}</p>}

      {requests.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Search requests</span>
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by organization or email…"
              className="w-full rounded-full border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          {selected.size > 0 && (
            <button type="button" disabled={bulkBusy} onClick={dismissSelected} className={buttonVariants('outline', 'sm')}>
              {bulkBusy ? 'Dismissing…' : `Dismiss ${selected.size} selected`}
            </button>
          )}
        </div>
      )}

      {requests.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconInbox className="h-8 w-8" />
          No requests yet.
        </Card>
      ) : filteredRequests.length === 0 ? (
        <Card className="py-12 text-center text-slate-400">No requests match your search.</Card>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredRequests.map((r) => (
            <Card key={r.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selected.has(r.id)}
                    onChange={() => toggleSelected(r.id)}
                    aria-label={`Select ${r.organizationName}`}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
                  />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{r.organizationName}</p>
                    {r.contactName && <p className="text-sm text-slate-500 dark:text-slate-400">{r.contactName}</p>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_TONE[r.status]}`}>{r.status}</span>
                  {r.tenantId && <span className="text-xs text-slate-400">Tenant created</span>}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600 dark:text-slate-300">
                <a href={`mailto:${r.email}`} className="flex items-center gap-1.5 hover:text-brand-600 dark:hover:text-brand-400">
                  <IconMail className="h-4 w-4" /> {r.email}
                </a>
                {r.phone && (
                  <a href={`tel:${r.phone}`} className="flex items-center gap-1.5 hover:text-brand-600 dark:hover:text-brand-400">
                    <IconPhone className="h-4 w-4" /> {r.phone}
                  </a>
                )}
              </div>

              {r.message && <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{r.message}</p>}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="mr-auto text-xs text-slate-400">
                  {r.submittedAt ? `Submitted ${r.submittedAt.toDate().toLocaleDateString()}` : ''}
                </span>
                {r.status !== 'reviewed' && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => acceptRequest(r)}
                    className={buttonVariants('primary', 'sm')}
                  >
                    {busyId === r.id ? 'Accepting…' : r.tenantId ? 'Resend invite' : 'Accept & invite coordinator'}
                  </button>
                )}
                {r.status !== 'dismissed' && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => setStatus(r.id, 'dismissed')}
                    className={buttonVariants('outline', 'sm')}
                  >
                    Dismiss
                  </button>
                )}
                {r.status !== 'pending' && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => setStatus(r.id, 'pending')}
                    className={buttonVariants('outline', 'sm')}
                  >
                    Reopen
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
