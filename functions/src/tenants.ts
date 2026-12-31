import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { auth, db } from './admin'
import { logAudit } from './auditLog'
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

/**
 * Blocking a tenant previously only hid it from public listings — its own Global/Location
 * Coordinators kept full dashboard access to a tenant that was supposedly blocked. This strips
 * their custom claims (immediately locking them out, same as rolesRevoke) while marking exactly
 * which users were disabled *because of the block* (disabledReason) so unblocking can restore
 * precisely those users — not anyone a Super Admin separately, deliberately revoked.
 */
async function cascadeCoordinatorAccess(tenantId: string, status: 'active' | 'blocked') {
  if (status === 'blocked') {
    const activeUsers = await db.collection('users').where('tenantId', '==', tenantId).where('status', '==', 'active').get()
    await Promise.all(
      activeUsers.docs.map(async (docSnap) => {
        await auth.setCustomUserClaims(docSnap.id, null)
        await docSnap.ref.set({ status: 'disabled', disabledReason: 'tenantBlocked', updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      }),
    )
  } else {
    const blockedByTenant = await db
      .collection('users')
      .where('tenantId', '==', tenantId)
      .where('disabledReason', '==', 'tenantBlocked')
      .get()
    await Promise.all(
      blockedByTenant.docs.map(async (docSnap) => {
        const data = docSnap.data()
        await auth.setCustomUserClaims(docSnap.id, {
          role: data.role,
          tenantId: data.tenantId,
          locationIds: data.locationIds ?? [],
          isAssistant: data.isAssistant ?? false,
        })
        await docSnap.ref.set(
          { status: 'active', disabledReason: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() },
          { merge: true },
        )
      }),
    )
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

  // Fast, friendly rejection for the common case. On its own this is a TOCTOU race (two
  // concurrent calls for the same slug could both pass it before either commits) — the
  // transaction below, via the tenantSlugs/{slug} reservation doc, is what actually makes the
  // claim atomic.
  const existing = await db.collection('tenants').where('slug', '==', slug).limit(1).get()
  if (!existing.empty) {
    throw new HttpsError('already-exists', `Slug "${slug}" is already taken.`)
  }

  const ref = db.collection('tenants').doc()
  const slugRef = db.collection('tenantSlugs').doc(slug)
  await db.runTransaction(async (tx) => {
    const slugSnap = await tx.get(slugRef)
    if (slugSnap.exists) {
      throw new HttpsError('already-exists', `Slug "${slug}" is already taken.`)
    }
    tx.set(slugRef, { tenantId: ref.id })
    tx.set(ref, {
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
  })
  await logAudit('tenant.created', uid, { tenantId: ref.id, slug, name: name.trim() })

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
  const uid = requireTenantAuthority(request, request.data.tenantId)
  const { tenantId, slug } = request.data

  if (!slug || !SLUG_PATTERN.test(slug)) {
    throw new HttpsError('invalid-argument', 'Slug must be lowercase letters, numbers and hyphens.')
  }

  const existing = await db.collection('tenants').where('slug', '==', slug).limit(1).get()
  if (!existing.empty && existing.docs[0].id !== tenantId) {
    throw new HttpsError('already-exists', `Slug "${slug}" is already taken.`)
  }

  const tenantRef = db.collection('tenants').doc(tenantId)
  const newSlugRef = db.collection('tenantSlugs').doc(slug)
  await db.runTransaction(async (tx) => {
    const [tenantSnap, newSlugSnap] = await Promise.all([tx.get(tenantRef), tx.get(newSlugRef)])
    if (!tenantSnap.exists) {
      throw new HttpsError('not-found', 'Tenant not found.')
    }
    const oldSlug = tenantSnap.data()!.slug as string | undefined
    if (oldSlug === slug) return // no-op: already this slug
    if (newSlugSnap.exists) {
      throw new HttpsError('already-exists', `Slug "${slug}" is already taken.`)
    }
    // A tenant created before this reservation scheme existed has no matching tenantSlugs doc —
    // deleting a nonexistent doc is a harmless no-op, so this stays safe for pre-existing tenants.
    if (oldSlug) tx.delete(db.collection('tenantSlugs').doc(oldSlug))
    tx.set(newSlugRef, { tenantId })
    tx.update(tenantRef, { slug, updatedAt: FieldValue.serverTimestamp() })
  })
  // Locations denormalize tenantSlug for the cross-tenant "near me" search result links — stale
  // otherwise. Blogs don't store it, and branches/services/reviews don't need it either.
  await cascadeToLocations(tenantId, { tenantSlug: slug })
  await logAudit('tenant.slugUpdated', uid, { tenantId, slug })
  return { ok: true }
})

interface SetVisibilityData {
  tenantId: string
  visibility: 'public' | 'hidden'
}

export const tenantsSetVisibility = onCall<SetVisibilityData>(async (request) => {
  const uid = requireSuperAdmin(request)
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
  await logAudit('tenant.visibilityChanged', uid, { tenantId, visibility })
  return { ok: true }
})

interface SetBlockedData {
  tenantId: string
  status: 'active' | 'blocked'
}

export const tenantsSetBlocked = onCall<SetBlockedData>(async (request) => {
  const uid = requireSuperAdmin(request)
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
  await cascadeCoordinatorAccess(tenantId, status)
  await logAudit('tenant.statusChanged', uid, { tenantId, status })
  return { ok: true }
})
