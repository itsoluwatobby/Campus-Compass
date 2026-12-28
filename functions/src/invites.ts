import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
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
  assertCanGrant(grantedBy, target)

  await db.collection('pendingInvites').doc(email).set({
    ...target,
    invitedBy: request.auth!.uid,
    createdAt: FieldValue.serverTimestamp(),
  })

  return { ok: true }
})

export const invitesClaim = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in required.')
  }
  const email = request.auth.token.email?.toLowerCase()
  if (!email) {
    throw new HttpsError('failed-precondition', 'Your account has no verified email.')
  }

  const inviteRef = db.collection('pendingInvites').doc(email)
  const inviteSnap = await inviteRef.get()
  if (!inviteSnap.exists) {
    return { claimed: false }
  }

  const invite = inviteSnap.data()!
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
  await inviteRef.delete()

  return { claimed: true, role: invite.role }
})
