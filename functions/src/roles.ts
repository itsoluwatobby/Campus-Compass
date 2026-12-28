import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { auth, db } from './admin'
import { assertCanGrant, grantRole, normalizeRole } from './roleAssignment'
import { callerClaims } from './authz'

interface AssignRoleData {
  uid: string
  role: string
  tenantId: string | null
  locationIds?: string[]
  isAssistant?: boolean
}

export const rolesAssign = onCall<AssignRoleData>(async (request) => {
  const grantedBy = callerClaims(request)
  const role = normalizeRole(request.data.role)
  const target = {
    role,
    tenantId: request.data.tenantId,
    locationIds: request.data.locationIds ?? [],
    isAssistant: request.data.isAssistant ?? false,
  }

  assertCanGrant(grantedBy, target)

  let user
  try {
    user = await auth.getUser(request.data.uid)
  } catch {
    throw new HttpsError('not-found', 'No user found with that ID.')
  }
  await grantRole(user.uid, user.email ?? '', target, request.auth!.uid)

  return { ok: true }
})

interface RevokeRoleData {
  uid: string
}

export const rolesRevoke = onCall<RevokeRoleData>(async (request) => {
  const grantedBy = callerClaims(request)
  const targetUid = request.data.uid

  const targetDoc = await db.collection('users').doc(targetUid).get()
  const targetData = targetDoc.data()
  if (!targetData) {
    throw new HttpsError('not-found', 'User has no role to revoke.')
  }

  // Reuse the same hierarchy check: revoking requires authority over the role being removed.
  assertCanGrant(grantedBy, { role: targetData.role, tenantId: targetData.tenantId })

  await auth.setCustomUserClaims(targetUid, null)
  await db.collection('users').doc(targetUid).set(
    { status: 'disabled', updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )

  return { ok: true }
})
