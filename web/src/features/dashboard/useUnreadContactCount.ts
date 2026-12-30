import { collection, onSnapshot, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { onSnapshotInChunks } from '../../firebase/chunkedIn'
import { db } from '../../firebase/client'

/**
 * No real email-notification infra exists in this app (see sendInviteNotification's comment on
 * why magic-link delivery can't be repurposed for arbitrary content) — this is the practical,
 * zero-new-infrastructure stand-in: an unread count badge in the sidebar, so a new contact
 * message is at least visible without opening the Contacts page. Counts client-side (status ==
 * 'new') off the SAME subscription shape ContactsPage already sets up, rather than filtering at
 * the query level, to avoid needing a new composite index for status + locationId-in.
 */
export function useUnreadContactCount(tenantId: string | null, isGlobalCoordinator: boolean, locationIds: string[]): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!tenantId) {
      setCount(0)
      return
    }
    const ref = collection(db, 'tenants', tenantId, 'contactMessages')
    if (isGlobalCoordinator) {
      return onSnapshot(query(ref), (snap) => {
        setCount(snap.docs.filter((d) => d.data().status === 'new').length)
      })
    }
    if (locationIds.length === 0) {
      setCount(0)
      return
    }
    return onSnapshotInChunks(ref, 'locationId', locationIds, (docs) => {
      setCount(docs.filter((d) => d.data().status === 'new').length)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, locationIds.join(',')])

  return count
}
