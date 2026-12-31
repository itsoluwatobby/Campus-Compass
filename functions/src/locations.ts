import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { db } from './admin'
import { requireTenantAuthority } from './authz'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

interface ReserveLocationSlugData {
  tenantId: string
  slug: string
}

/**
 * LocationForm's old dupe check queried only the SAME branch's locations for a matching slug, but
 * the public lookup (getLocationBySlug) is a tenant-wide collectionGroup query with no branch
 * filter at all — two different branches in the same tenant could end up with an identical slug,
 * and the public page would resolve to an arbitrary one of them. This makes slug uniqueness
 * correctly tenant-wide AND atomic (a transactional reservation doc, same pattern as
 * tenantsCreate's tenantSlugs), instead of a race-prone, wrongly-scoped read-then-write query.
 *
 * Deliberately simple: claimed on create, never released on delete or re-claimed on rename — a
 * slug that's been used once can't be reused within the same tenant, even if its location is
 * later removed. Acceptable tradeoff for the complexity it avoids (a delete trigger, or a rename
 * path); location slugs are not a frequently-churned resource.
 */
export const locationsReserveSlug = onCall<ReserveLocationSlugData>(async (request) => {
  requireTenantAuthority(request, request.data.tenantId)
  const { tenantId, slug } = request.data
  if (!slug || !SLUG_PATTERN.test(slug)) {
    throw new HttpsError('invalid-argument', 'Slug must be lowercase letters, numbers and hyphens.')
  }

  const slugRef = db.collection('tenants').doc(tenantId).collection('locationSlugs').doc(slug)
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(slugRef)
    if (snap.exists) {
      throw new HttpsError('already-exists', `Slug "${slug}" is already used by another location in this organization.`)
    }
    tx.set(slugRef, { reservedAt: FieldValue.serverTimestamp() })
  })

  return { ok: true }
})
