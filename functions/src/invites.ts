import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { logAudit } from './auditLog'
import { db } from './admin'
import { callerClaims } from './authz'
import { assertCanGrant, grantRole, normalizeRole } from './roleAssignment'

interface CreateInviteData {
  email: string
  role: string
  tenantId: string | null
  locationIds?: string[]
  isAssistant?: boolean
}

// pendingInvites is keyed by `${tenantId ?? 'platform'}_${email}`, not email alone — a plain
// email key meant inviting the same person from two different tenants silently clobbered
// whichever invite was created first, with no warning in any of the three admin UIs that create
// invites (RolesPage, TenantsPage, OnboardingRequestsPage).
function pendingInviteId(tenantId: string | null, email: string): string {
  return `${tenantId ?? 'platform'}_${email}`
}

export const invitesCreate = onCall<CreateInviteData>(async (request) => {
  const grantedBy = callerClaims(request)
  const email = request.data.email?.trim().toLowerCase()
  if (!email || !email.includes('@')) {
    throw new HttpsError('invalid-argument', 'A valid email is required.')
  }

  const role = normalizeRole(request.data.role)
  const target = {
    role,
    tenantId: request.data.tenantId,
    locationIds: request.data.locationIds ?? [],
    isAssistant: request.data.isAssistant ?? false,
  }
  await assertCanGrant(grantedBy, target)

  // If this email already has an account, applying the grant immediately (rather than only via
  // the pendingInvites/claim-on-first-sign-in path) fixes a previously silent no-op: re-inviting
  // an existing coordinator to change their locations/isAssistant never took effect, since
  // invitesClaim only ever runs for a user who doesn't have a role yet.
  const existingUser = await db.collection('users').where('email', '==', email).limit(1).get()
  if (!existingUser.empty) {
    const uid = existingUser.docs[0].id
    await grantRole(uid, email, target, request.auth!.uid)
    await logAudit('invite.appliedImmediately', request.auth!.uid, { email, role: target.role, tenantId: target.tenantId, uid })
    return { ok: true, appliedImmediately: true }
  }

  await db.collection('pendingInvites').doc(pendingInviteId(target.tenantId, email)).set({
    ...target,
    email,
    invitedBy: request.auth!.uid,
    createdAt: FieldValue.serverTimestamp(),
  })
  await logAudit('invite.created', request.auth!.uid, { email, role: target.role, tenantId: target.tenantId })

  return { ok: true, appliedImmediately: false }
})

export const invitesClaim = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in required.')
  }
  const email = request.auth.token.email?.toLowerCase()
  if (!email) {
    throw new HttpsError('failed-precondition', 'Your account has no verified email.')
  }

  // Doc ID is tenant-scoped, so a direct .doc(email) lookup no longer works — query by the
  // explicit `email` field instead. If more than one tenant has a pending invite for this email,
  // the first one found (arbitrary order) is claimed; the rest are left pending.
  const inviteSnap = await db.collection('pendingInvites').where('email', '==', email).limit(1).get()
  if (inviteSnap.empty) {
    return { claimed: false }
  }

  const inviteDoc = inviteSnap.docs[0]
  const invite = inviteDoc.data()
  await grantRole(
    request.auth.uid,
    email,
    {
      role: invite.role,
      tenantId: invite.tenantId,
      locationIds: invite.locationIds ?? [],
      isAssistant: invite.isAssistant ?? false,
    },
    invite.invitedBy,
  )
  await inviteDoc.ref.delete()
  await logAudit('invite.claimed', request.auth.uid, { email, role: invite.role, tenantId: invite.tenantId })

  return { claimed: true, role: invite.role }
})
