import { FieldValue } from 'firebase-admin/firestore'
import { db } from './admin'

/**
 * Append-only trail of who invited/revoked/blocked/accepted what — superAdmin-only to read (see
 * firestore.rules), backend-only to write. Best-effort is NOT the right call here (unlike, say,
 * analytics): a failed audit write should surface, not be silently swallowed, so callers await
 * this directly rather than wrapping it in a try/catch.
 */
export async function logAudit(action: string, actorUid: string, details: Record<string, unknown> = {}): Promise<void> {
  await db.collection('auditLog').add({
    action,
    actorUid,
    ...details,
    createdAt: FieldValue.serverTimestamp(),
  })
}
