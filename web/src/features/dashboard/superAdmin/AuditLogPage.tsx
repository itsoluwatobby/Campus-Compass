import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { IconFileText } from '../../../components/icons'
import { db } from '../../../firebase/client'

const MAX_ENTRIES = 200

interface AuditEntry {
  id: string
  action: string
  actorUid: string
  createdAt: { toDate(): Date } | null
  // Every other field a logAudit() call happened to pass (email, tenantId, role, slug, …) —
  // kept as the raw doc data rather than named fields so this page doesn't need a matching
  // update every time a new call site adds a new detail.
  raw: Record<string, unknown>
}

const ACTION_LABELS: Record<string, string> = {
  'invite.created': 'Invite created',
  'invite.appliedImmediately': 'Access updated (existing account)',
  'invite.claimed': 'Invite claimed',
  'role.assigned': 'Role assigned',
  'role.revoked': 'Role revoked',
  'tenant.created': 'Tenant created',
  'tenant.slugUpdated': 'Tenant slug updated',
  'tenant.visibilityChanged': 'Tenant visibility changed',
  'tenant.statusChanged': 'Tenant status changed',
}

const HIDDEN_KEYS = new Set(['action', 'actorUid', 'createdAt'])

function describeDetails(entry: AuditEntry): string {
  return Object.entries(entry.raw)
    .filter(([key, value]) => !HIDDEN_KEYS.has(key) && value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(' · ')
}

export function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])

  useEffect(() => {
    const q = query(collection(db, 'auditLog'), orderBy('createdAt', 'desc'), limit(MAX_ENTRIES))
    return onSnapshot(q, (snap) => {
      setEntries(
        snap.docs.map((d) => {
          const data = d.data()
          return {
            id: d.id,
            action: data.action as string,
            actorUid: data.actorUid as string,
            createdAt: (data.createdAt as { toDate(): Date } | undefined) ?? null,
            raw: data,
          }
        }),
      )
    })
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Audit log</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Who invited, revoked, blocked, or created what — most recent {MAX_ENTRIES} entries.
        </p>
      </div>

      {entries.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconFileText className="h-8 w-8" />
          No activity recorded yet.
        </Card>
      ) : (
        <Card className="flex flex-col divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {entries.map((entry) => (
            <div key={entry.id} className="flex flex-col gap-1 px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-900 dark:text-white">{ACTION_LABELS[entry.action] ?? entry.action}</span>
                <span className="text-xs text-slate-400">{entry.createdAt ? entry.createdAt.toDate().toLocaleString() : ''}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                by {entry.actorUid}
                {describeDetails(entry) ? ` · ${describeDetails(entry)}` : ''}
              </p>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
