import { distanceBetween, geohashQueryBounds } from 'geofire-common'
import {
  collectionGroup,
  type DocumentData,
  doc,
  endAt,
  getDoc,
  getDocs,
  orderBy,
  query,
  startAt,
} from 'firebase/firestore'
import { useCallback, useState } from 'react'
import { db } from '../firebase/client'
import type { LatLng } from './LocationPicker'

export interface NearestBranchResult {
  branchId: string
  tenantId: string
  tenantSlug: string
  tenantName: string
  branchSlug: string
  name: string
  location: LatLng
  distanceKm: number
}

/**
 * Client-side, public, no Cloud Function hop: geohash range queries across the `branches`
 * collection group, trimmed to the true radius with a haversine check (geohash boxes over-match
 * at the corners), then resolved against each distinct tenant to confirm it's still public and
 * to pick up its slug for linking.
 */
export function useNearestBranches() {
  const [results, setResults] = useState<NearestBranchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const search = useCallback(async (center: LatLng, radiusKm = 50, limitCount = 10) => {
    setLoading(true)
    setError(null)
    try {
      const radiusInM = radiusKm * 1000
      const bounds = geohashQueryBounds([center.lat, center.lng], radiusInM)
      const branchesGroup = collectionGroup(db, 'branches')

      const snapshots = await Promise.all(
        bounds.map(([start, end]) => getDocs(query(branchesGroup, orderBy('geohash'), startAt(start), endAt(end)))),
      )

      const withinRadius = new Map<string, { data: DocumentData; distanceKm: number }>()
      for (const snap of snapshots) {
        for (const docSnap of snap.docs) {
          const data = docSnap.data()
          const location = data.location as LatLng | undefined
          if (!location) continue
          const distanceKm = distanceBetween([location.lat, location.lng], [center.lat, center.lng])
          if (distanceKm * 1000 <= radiusInM && data.isPublished) {
            withinRadius.set(docSnap.id, { data, distanceKm })
          }
        }
      }

      const candidates = Array.from(withinRadius.entries())
        .map(([branchId, v]) => ({ branchId, ...v }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, limitCount)

      const tenantIds = Array.from(new Set(candidates.map((c) => c.data.tenantId as string)))
      const tenantSnaps = await Promise.all(tenantIds.map((id) => getDoc(doc(db, 'tenants', id))))
      const tenantById = new Map(
        tenantSnaps.filter((s) => s.exists() && s.data()?.visibility === 'public' && s.data()?.status === 'active').map((s) => [s.id, s.data()!]),
      )

      setResults(
        candidates
          .filter((c) => tenantById.has(c.data.tenantId))
          .map((c) => {
            const tenant = tenantById.get(c.data.tenantId)!
            return {
              branchId: c.branchId,
              tenantId: c.data.tenantId,
              tenantSlug: tenant.slug,
              tenantName: tenant.name,
              branchSlug: c.data.slug,
              name: c.data.name,
              location: c.data.location,
              distanceKm: c.distanceKm,
            }
          }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.')
    } finally {
      setLoading(false)
    }
  }, [])

  return { results, loading, error, search }
}
