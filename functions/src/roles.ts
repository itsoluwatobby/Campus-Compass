import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { auth, db } from './admin'
import { logAudit } from './auditLog'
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

  await assertCanGrant(grantedBy, target)

  let user
  try {
    user = await auth.getUser(request.data.uid)
  } catch {
    throw new HttpsError('not-found', 'No user found with that ID.')
  }
  await grantRole(user.uid, user.email ?? '', target, request.auth!.uid)
  await logAudit('role.assigned', request.auth!.uid, { targetUid: user.uid, targetEmail: user.email, role: target.role, tenantId: target.tenantId })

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
  // skipLocationCheck: a location referenced by this grant may have since been deleted, and that
  // must never block the ability to revoke access.
  await assertCanGrant(grantedBy, { role: targetData.role, tenantId: targetData.tenantId, locationIds: targetData.locationIds ?? [] }, { skipLocationCheck: true })

  // Refuse to leave a tenant with zero Global Coordinators, or the platform with zero Super
  // Admins — either would leave nobody with authority to grant roles back. Scoped to `active`
  // peers only, so a tenant that's already down to one (the rest already revoked/disabled) can
  // still have that last one explicitly revoked if that's really the intent — this only stops
  // revoking the LAST remaining active one as an accidental lockout.
  if (targetData.role === 'globalCoordinator' && targetData.status === 'active') {
    const peers = await db
      .collection('users')
      .where('tenantId', '==', targetData.tenantId)
      .where('role', '==', 'globalCoordinator')
      .where('status', '==', 'active')
      .get()
    if (peers.docs.length <= 1) {
      throw new HttpsError('failed-precondition', 'Cannot revoke the only active Global Coordinator for this tenant.')
    }
  }
  if (targetData.role === 'superAdmin' && targetData.status === 'active') {
    const peers = await db.collection('users').where('role', '==', 'superAdmin').where('status', '==', 'active').get()
    if (peers.docs.length <= 1) {
      throw new HttpsError('failed-precondition', 'Cannot revoke the only active Super Admin.')
    }
  }

  await auth.setCustomUserClaims(targetUid, null)
  await db.collection('users').doc(targetUid).set(
    { status: 'disabled', updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )
  await logAudit('role.revoked', request.auth!.uid, { targetUid, targetEmail: targetData.email, role: targetData.role, tenantId: targetData.tenantId })

  return { ok: true }
})
