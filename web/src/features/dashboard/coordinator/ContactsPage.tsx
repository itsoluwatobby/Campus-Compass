import { collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconInbox, IconUsers } from '../../../components/icons'
import { onSnapshotInChunks } from '../../../firebase/chunkedIn'
import { db } from '../../../firebase/client'

interface ContactMessage {
  id: string
  branchId: string | null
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
  branchIds: string[]
}

export function ContactsPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const isGlobalCoordinator = claims.role === 'globalCoordinator'

  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [coordinators, setCoordinators] = useState<CoordinatorEntry[]>([])

  useEffect(() => {
    if (!isGlobalCoordinator && claims.branchIds.length === 0) {
      setMessages([])
      return
    }
    const ref = collection(db, 'tenants', tenantId, 'contactMessages')

    if (isGlobalCoordinator) {
      return onSnapshot(query(ref), (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })))
      })
    }

    // 'in' queries cap at 10 values — a coordinator assigned to an 11th branch would otherwise
    // silently stop seeing that branch's messages with no error.
    return onSnapshotInChunks(ref, 'branchId', claims.branchIds, (docs) => {
      setMessages(docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, claims.branchIds.join(',')])

  useEffect(() => {
    if (!isGlobalCoordinator) return
    return onSnapshot(query(collection(db, 'users'), where('tenantId', '==', tenantId)), (snap) => {
      setCoordinators(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoordinatorEntry, 'id'>) })))
    })
  }, [tenantId, isGlobalCoordinator])

  async function setStatus(messageId: string, status: ContactMessage['status']) {
    await updateDoc(doc(db, 'tenants', tenantId, 'contactMessages', messageId), { status })
  }

  async function remove(messageId: string) {
    await deleteDoc(doc(db, 'tenants', tenantId, 'contactMessages', messageId))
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
                    {c.branchIds?.length ? ` · ${c.branchIds.length} branch(es)` : ''}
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

        {messages.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
            <IconInbox className="h-8 w-8" />
            No messages yet.
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((m) => (
              <Card key={m.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {m.name} <span className="font-normal text-slate-400">· {m.email}</span>
                  </p>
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
                <p className="text-sm text-slate-600 dark:text-slate-300">{m.message}</p>
                <div className="flex gap-2 pt-1">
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
    </div>
  )
}
