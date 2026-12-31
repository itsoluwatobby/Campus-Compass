import { collection, documentId, getDocs } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { getDocsInChunks } from '../../../firebase/chunkedIn'
import { db } from '../../../firebase/client'

export interface LocationOption {
  id: string
  name: string
  branchId: string
  branchName: string
}

/**
 * A flat list of locations for dashboard pickers (blog scope, contact-message scope, invite
 * scoping) — a Global Coordinator sees every location across every branch; a Location Coordinator
 * sees only their own, resolved via `locationIndex` since their locationIds claim can span several
 * branches (same mechanism LocationsPage uses — see firestore.rules for why this needs an index
 * rather than a collection-group query).
 */
export function useLocationOptions(tenantId: string, isGlobalCoordinator: boolean, locationIds: string[]) {
  const [options, setOptions] = useState<LocationOption[]>([])

  useEffect(() => {
    let cancelled = false

    async function load() {
      const branchesSnap = isGlobalCoordinator
        ? await getDocs(collection(db, 'tenants', tenantId, 'branches'))
        : null

      if (isGlobalCoordinator && branchesSnap) {
        const groups = await Promise.all(
          branchesSnap.docs.map(async (branchDoc) => {
            const branchName = (branchDoc.data().name as string) ?? branchDoc.id
            const locSnap = await getDocs(collection(db, 'tenants', tenantId, 'branches', branchDoc.id, 'locations'))
            return locSnap.docs.map((d) => ({
              id: d.id,
              name: d.data().name as string,
              branchId: branchDoc.id,
              branchName,
            }))
          }),
        )
        if (!cancelled) setOptions(groups.flat())
        return
      }

      if (locationIds.length === 0) {
        if (!cancelled) setOptions([])
        return
      }
      const indexDocs = await getDocsInChunks(collection(db, 'tenants', tenantId, 'locationIndex'), documentId(), locationIds)
      const idsByBranch = new Map<string, string[]>()
      for (const d of indexDocs) {
        const branchId = (d.data() as { branchId: string }).branchId
        idsByBranch.set(branchId, [...(idsByBranch.get(branchId) ?? []), d.id])
      }
      const branchNames = new Map(
        (await getDocs(collection(db, 'tenants', tenantId, 'branches'))).docs.map((d) => [d.id, d.data().name as string]),
      )
      const groups = await Promise.all(
        Array.from(idsByBranch.entries()).map(async ([branchId, ids]) => {
          const locDocs = await getDocsInChunks(
            collection(db, 'tenants', tenantId, 'branches', branchId, 'locations'),
            documentId(),
            ids,
          )
          return locDocs.map((d) => ({
            id: d.id,
            name: d.data().name as string,
            branchId,
            branchName: branchNames.get(branchId) ?? branchId,
          }))
        }),
      )
      if (!cancelled) setOptions(groups.flat())
    }

    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, locationIds.join(',')])

  return options
}
