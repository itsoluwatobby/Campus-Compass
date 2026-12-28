import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { db } from './admin'
import { requireSuperAdmin, requireTenantAuthority } from './authz'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const BATCH_CHUNK_SIZE = 400 // stays well under Firestore's 500-write batch limit

/**
 * Firestore can only grant a `list` request (a query, as opposed to a single `get`) when the rule
 * is provable from the query's own filters and the candidate document's own fields — never from a
 * get() to a different document (see firestore.rules). Blog listings (the public tenant page, a
 * coordinator's dashboard, and the public blog pages) are `list` queries, so tenantVisibility/
 * tenantStatus are denormalized onto every blog doc — this is the one place that keeps it in sync
 * whenever the tenant itself changes. (Branches no longer carry any tenant-derived field at all —
 * they're a dashboard-only grouping container with no public page of their own.)
 */
async function cascadeTenantFields(
  tenantId: string,
  fields: Record<string, unknown>,
  subcollections: string[] = ['blogs'],
) {
  const tenantRef = db.collection('tenants').doc(tenantId)
  for (const subcollection of subcollections) {
    const snap = await tenantRef.collection(subcollection).get()
    for (let i = 0; i < snap.docs.length; i += BATCH_CHUNK_SIZE) {
      const batch = db.batch()
      for (const docSnap of snap.docs.slice(i, i + BATCH_CHUNK_SIZE)) {
        batch.update(docSnap.ref, fields)
      }
      await batch.commit()
    }
  }
}

/**
 * Locations live two levels deep (tenants/{t}/branches/{b}/locations/{l}), so the tenantRef
 * subcollection walk above can't reach them directly. Walking branches first and then each one's
 * `locations` keeps every read a plain scoped collection query (always auto-indexed) rather than a
 * collectionGroup query, which would need an explicit collection-group field-index deployed first —
 * not worth that extra ops step for an occasional admin cascade.
 */
async function cascadeToLocations(tenantId: string, fields: Record<string, unknown>) {
  const branchesSnap = await db.collection('tenants').doc(tenantId).collection('branches').get()
  for (const branchDoc of branchesSnap.docs) {
    const snap = await branchDoc.ref.collection('locations').get()
    for (let i = 0; i < snap.docs.length; i += BATCH_CHUNK_SIZE) {
      const batch = db.batch()
      for (const docSnap of snap.docs.slice(i, i + BATCH_CHUNK_SIZE)) {
        batch.update(docSnap.ref, fields)
      }
      await batch.commit()
    }
  }
}

/**
 * `services` and `reviews` live three levels deep (tenants/{t}/branches/{b}/locations/{l}/
 * services|reviews) — one level deeper than `cascadeToLocations` reaches. Same reasoning: walk
 * branches, then each branch's locations, then each location's nested subcollections, keeping
 * every read a plain scoped query.
 */
async function cascadeToLocationNestedGroups(
  tenantId: string,
  fields: Record<string, unknown>,
  nestedCollections: string[] = ['services', 'reviews'],
) {
  const branchesSnap = await db.collection('tenants').doc(tenantId).collection('branches').get()
  for (const branchDoc of branchesSnap.docs) {
    const locationsSnap = await branchDoc.ref.collection('locations').get()
    for (const locationDoc of locationsSnap.docs) {
      for (const nested of nestedCollections) {
        const snap = await locationDoc.ref.collection(nested).get()
        for (let i = 0; i < snap.docs.length; i += BATCH_CHUNK_SIZE) {
          const batch = db.batch()
          for (const docSnap of snap.docs.slice(i, i + BATCH_CHUNK_SIZE)) {
            batch.update(docSnap.ref, fields)
          }
          await batch.commit()
        }
      }
    }
  }
}

interface CreateTenantData {
  slug: string
  name: string
  logoUrl?: string
}

export const tenantsCreate = onCall<CreateTenantData>(async (request) => {
  const uid = requireSuperAdmin(request)
  const { slug, name, logoUrl } = request.data

  if (!slug || !SLUG_PATTERN.test(slug)) {
    throw new HttpsError('invalid-argument', 'Slug must be lowercase letters, numbers and hyphens.')
  }
  if (!name || !name.trim()) {
    throw new HttpsError('invalid-argument', 'Name is required.')
  }

  const existing = await db.collection('tenants').where('slug', '==', slug).limit(1).get()
  if (!existing.empty) {
    throw new HttpsError('already-exists', `Slug "${slug}" is already taken.`)
  }

  const ref = db.collection('tenants').doc()
  await ref.set({
    slug,
    name: name.trim(),
    logoUrl: logoUrl ?? null,
    status: 'active',
    visibility: 'hidden',
    themeConfig: {
      paletteId: 'default',
      fontId: 'default',
      defaultMode: 'system',
    },
    footerConfig: {
      orgName: name.trim(),
      address: '',
      contactEmail: '',
      contactPhone: '',
      socials: {},
      termsUrl: '',
      privacyUrl: '',
    },
    createdBy: uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })

  return { tenantId: ref.id }
})

interface UpdateSlugData {
  tenantId: string
  slug: string
}

// Global Coordinators manage this themselves from the app-config screen (per the spec's "Tenant
// and branch slug setup" sitting under App configuration, not Global App config/Super-Admin-only)
// — but slug uniqueness is global across all tenants, which Firestore has no way to enforce as a
// rule, so (like tenantsCreate) this has to be a Cloud Function, not a Tier-B client write.
export const tenantsUpdateSlug = onCall<UpdateSlugData>(async (request) => {
  requireTenantAuthority(request, request.data.tenantId)
  const { tenantId, slug } = request.data

  if (!slug || !SLUG_PATTERN.test(slug)) {
    throw new HttpsError('invalid-argument', 'Slug must be lowercase letters, numbers and hyphens.')
  }

  const existing = await db.collection('tenants').where('slug', '==', slug).limit(1).get()
  if (!existing.empty && existing.docs[0].id !== tenantId) {
    throw new HttpsError('already-exists', `Slug "${slug}" is already taken.`)
  }

  await db.collection('tenants').doc(tenantId).update({
    slug,
    updatedAt: FieldValue.serverTimestamp(),
  })
  // Locations denormalize tenantSlug for the cross-tenant "near me" search result links — stale
  // otherwise. Blogs don't store it, and branches/services/reviews don't need it either.
  await cascadeToLocations(tenantId, { tenantSlug: slug })
  return { ok: true }
})

interface SetVisibilityData {
  tenantId: string
  visibility: 'public' | 'hidden'
}

export const tenantsSetVisibility = onCall<SetVisibilityData>(async (request) => {
  requireSuperAdmin(request)
  const { tenantId, visibility } = request.data
  if (visibility !== 'public' && visibility !== 'hidden') {
    throw new HttpsError('invalid-argument', 'visibility must be "public" or "hidden".')
  }
  await db.collection('tenants').doc(tenantId).update({
    visibility,
    updatedAt: FieldValue.serverTimestamp(),
  })
  await cascadeTenantFields(tenantId, { tenantVisibility: visibility })
  await cascadeToLocations(tenantId, { tenantVisibility: visibility })
  await cascadeToLocationNestedGroups(tenantId, { tenantVisibility: visibility })
  return { ok: true }
})

interface SetBlockedData {
  tenantId: string
  status: 'active' | 'blocked'
}

export const tenantsSetBlocked = onCall<SetBlockedData>(async (request) => {
  requireSuperAdmin(request)
  const { tenantId, status } = request.data
  if (status !== 'active' && status !== 'blocked') {
    throw new HttpsError('invalid-argument', 'status must be "active" or "blocked".')
  }
  await db.collection('tenants').doc(tenantId).update({
    status,
    updatedAt: FieldValue.serverTimestamp(),
  })
  await cascadeTenantFields(tenantId, { tenantStatus: status })
  await cascadeToLocations(tenantId, { tenantStatus: status })
  await cascadeToLocationNestedGroups(tenantId, { tenantStatus: status })
  return { ok: true }
})
