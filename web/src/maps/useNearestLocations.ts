import { distanceBetween, geohashQueryBounds } from 'geofire-common'
import { collectionGroup, type DocumentData, endAt, getDocs, orderBy, query, startAt, where } from 'firebase/firestore'
import { useCallback, useState } from 'react'
import { db } from '../firebase/client'
import type { LatLng } from './LocationPicker'

export interface NearestLocationResult {
  locationId: string
  tenantId: string
  tenantSlug: string
  tenantName: string
  locationSlug: string
  name: string
  address: string | null
  imageUrl: string | null
  capacityStatus: 'low' | 'moderate' | 'high' | null
  location: LatLng
  distanceKm: number
}

/**
 * Client-side, public, no Cloud Function hop: geohash range queries across the `locations`
 * collection group, trimmed to the true radius with a haversine check (geohash boxes over-match
 * at the corners).
 *
 * The `where('tenantVisibility', ...)` / `where('tenantStatus', ...)` filters are load-bearing,
 * not an optimization: Firestore only grants a collection-group `list` request when it can prove
 * every possible result satisfies the security rule from the query's own filters — it does not
 * (and cannot) evaluate a rule that depends on a get() to a different document per result the way
 * `get` requests are evaluated. tenantVisibility/tenantStatus are denormalized onto each location
 * doc for exactly this reason (kept in sync by the tenantsSetVisibility/tenantsSetBlocked Cloud
 * Functions), which also means tenantSlug/tenantName can be read straight off the location doc
 * instead of a separate per-tenant lookup.
 */
export function useNearestLocations() {
  const [results, setResults] = useState<NearestLocationResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const search = useCallback(async (center: LatLng, radiusKm = 50, limitCount = 10) => {
    setLoading(true)
    setError(null)
    try {
      const radiusInM = radiusKm * 1000
      const bounds = geohashQueryBounds([center.lat, center.lng], radiusInM)
      const locationsGroup = collectionGroup(db, 'locations')

      const snapshots = await Promise.all(
        bounds.map(([start, end]) =>
          getDocs(
            query(
              locationsGroup,
              where('tenantVisibility', '==', 'public'),
              where('tenantStatus', '==', 'active'),
              orderBy('geohash'),
              startAt(start),
              endAt(end),
            ),
          ),
        ),
      )

      const withinRadius = new Map<string, { data: DocumentData; distanceKm: number }>()
      for (const snap of snapshots) {
        for (const docSnap of snap.docs) {
          const data = docSnap.data()
          const location = data.location as LatLng | undefined
          if (!location || !data.isPublished) continue
          const distanceKm = distanceBetween([location.lat, location.lng], [center.lat, center.lng])
          if (distanceKm * 1000 <= radiusInM) {
            withinRadius.set(docSnap.id, { data, distanceKm })
          }
        }
      }

      setResults(
        Array.from(withinRadius.entries())
          .map(([locationId, v]) => ({
            locationId,
            tenantId: v.data.tenantId as string,
            tenantSlug: v.data.tenantSlug as string,
            tenantName: v.data.tenantName as string,
            locationSlug: v.data.slug as string,
            name: v.data.name as string,
            address: (v.data.address as string | undefined) ?? null,
            imageUrl: (v.data.imageUrl as string | undefined) ?? null,
            capacityStatus: (v.data.capacityStatus as 'low' | 'moderate' | 'high' | undefined) ?? null,
            location: v.data.location as LatLng,
            distanceKm: v.distanceKm,
          }))
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, limitCount),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.')
    } finally {
      setLoading(false)
    }
  }, [])

  return { results, loading, error, search }
}
