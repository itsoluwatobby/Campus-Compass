import { collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconInbox, IconMail, IconMessageCircle, IconPhone, IconSearch, IconUsers, IconX } from '../../../components/icons'
import { onSnapshotInChunks } from '../../../firebase/chunkedIn'
import { db } from '../../../firebase/client'
import { mailtoLink, telLink, whatsappLink } from '../../../lib/contactLinks'

interface ContactMessage {
  id: string
  locationId: string | null
  name: string
  email: string
  phone: string
  message: string
  status: 'new' | 'read' | 'archived'
}

interface CoordinatorEntry {
  id: string
  email: string
  displayName?: string
  role: string
  locationIds: string[]
}

export function ContactsPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const isGlobalCoordinator = claims.role === 'globalCoordinator'

  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [coordinators, setCoordinators] = useState<CoordinatorEntry[]>([])
  const [expanded, setExpanded] = useState<ContactMessage | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!isGlobalCoordinator && claims.locationIds.length === 0) {
      setMessages([])
      return
    }
    const ref = collection(db, 'tenants', tenantId, 'contactMessages')

    if (isGlobalCoordinator) {
      return onSnapshot(query(ref), (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })))
      })
    }

    // 'in' queries cap at 10 values — a coordinator assigned to an 11th location would otherwise
    // silently stop seeing that location's messages with no error.
    return onSnapshotInChunks(ref, 'locationId', claims.locationIds, (docs) => {
      setMessages(docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, claims.locationIds.join(',')])

  useEffect(() => {
    if (!isGlobalCoordinator) return
    return onSnapshot(query(collection(db, 'users'), where('tenantId', '==', tenantId)), (snap) => {
      setCoordinators(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoordinatorEntry, 'id'>) })))
    })
  }, [tenantId, isGlobalCoordinator])

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return messages
    return messages.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.message.toLowerCase().includes(q),
    )
  }, [messages, search])

  async function setStatus(messageId: string, status: ContactMessage['status']) {
    await updateDoc(doc(db, 'tenants', tenantId, 'contactMessages', messageId), { status })
    setExpanded((prev) => (prev && prev.id === messageId ? { ...prev, status } : prev))
  }

  async function remove(messageId: string) {
    if (!window.confirm('Delete this message? This cannot be undone.')) return
    await deleteDoc(doc(db, 'tenants', tenantId, 'contactMessages', messageId))
    setExpanded((prev) => (prev?.id === messageId ? null : prev))
  }

  return (
    <div className="flex flex-col gap-10">
      {isGlobalCoordinator && (
        <section className="flex flex-col gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Coordinators</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Everyone with dashboard access in this tenant.</p>
          </div>
          {coordinators.length === 0 ? (
            <Card className="flex flex-col items-center gap-2 py-10 text-center text-slate-400">
              <IconUsers className="h-7 w-7" />
              No coordinators yet.
            </Card>
          ) : (
            <Card className="flex flex-col divide-y divide-slate-100 p-0 dark:divide-slate-800">
              {coordinators.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span className="font-medium text-slate-900 dark:text-white">{c.displayName ?? c.email}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {c.role}
                    {c.locationIds?.length ? ` · ${c.locationIds.length} location(s)` : ''}
                  </span>
                </div>
              ))}
            </Card>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Inbox</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Messages visitors sent through the public contact form.</p>
        </div>

        {messages.length > 0 && (
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Search messages</span>
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or message…"
              className="w-full rounded-full border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
        )}

        {messages.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
            <IconInbox className="h-8 w-8" />
            No messages yet.
          </Card>
        ) : filteredMessages.length === 0 ? (
          <Card className="py-12 text-center text-slate-400">No messages match your search.</Card>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredMessages.map((m) => (
              <Card key={m.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpanded(m)}
                    className="text-left font-semibold text-slate-900 hover:underline dark:text-white"
                  >
                    {m.name} <span className="font-normal text-slate-400">· {m.email}</span>
                  </button>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide ${
                      m.status === 'new'
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{m.message}</p>
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => setExpanded(m)} className={buttonVariants('ghost', 'sm')}>
                    View
                  </button>
                  {m.status !== 'read' && (
                    <button type="button" onClick={() => setStatus(m.id, 'read')} className={buttonVariants('outline', 'sm')}>
                      Mark read
                    </button>
                  )}
                  {m.status !== 'archived' && (
                    <button type="button" onClick={() => setStatus(m.id, 'archived')} className={buttonVariants('outline', 'sm')}>
                      Archive
                    </button>
                  )}
                  {isGlobalCoordinator && (
                    <button type="button" onClick={() => remove(m.id)} className={buttonVariants('danger', 'sm')}>
                      Delete
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setExpanded(null)}
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-lg flex-col gap-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{expanded.name}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">{expanded.email}</p>
                {expanded.phone && <p className="text-sm text-slate-500 dark:text-slate-400">{expanded.phone}</p>}
              </div>
              <button
                type="button"
                onClick={() => setExpanded(null)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>

            <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800/50 dark:text-slate-200">
              {expanded.message}
            </p>

            <div className="flex flex-wrap gap-2">
              <a href={mailtoLink(expanded.email)} className={buttonVariants('outline', 'sm')}>
                <IconMail className="h-4 w-4" /> Email
              </a>
              {expanded.phone && (
                <>
                  <a href={telLink(expanded.phone)} className={buttonVariants('outline', 'sm')}>
                    <IconPhone className="h-4 w-4" /> Call
                  </a>
                  <a
                    href={whatsappLink(expanded.phone, `Hi ${expanded.name}, thanks for reaching out.`)}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants('outline', 'sm')}
                  >
                    <IconMessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              {expanded.status !== 'read' && (
                <button type="button" onClick={() => setStatus(expanded.id, 'read')} className={buttonVariants('outline', 'sm')}>
                  Mark read
                </button>
              )}
              {expanded.status !== 'archived' && (
                <button type="button" onClick={() => setStatus(expanded.id, 'archived')} className={buttonVariants('outline', 'sm')}>
                  Archive
                </button>
              )}
              {isGlobalCoordinator && (
                <button type="button" onClick={() => remove(expanded.id)} className={buttonVariants('danger', 'sm')}>
                  Delete
                </button>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
