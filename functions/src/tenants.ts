import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { db } from './admin'
import { requireSuperAdmin } from './authz'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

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
    },
    createdBy: uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })

  return { tenantId: ref.id }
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
  return { ok: true }
})
