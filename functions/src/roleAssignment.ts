import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { auth, db } from './admin'
import type { Claims, Role } from './types'

/**
 * Shared by roles-assign and invites-claim. Validates that `grantedBy` is allowed to hand out
 * `target`, then sets custom claims and mirrors them onto users/{uid} in one place so the two
 * can never drift apart.
 */
export function assertCanGrant(grantedBy: Partial<Claims>, target: Pick<Claims, 'role' | 'tenantId'>) {
  if (grantedBy.role === 'superAdmin') return // unrestricted

  if (grantedBy.role === 'globalCoordinator') {
    if (target.role !== 'locationCoordinator') {
      throw new HttpsError('permission-denied', 'Global Coordinators can only grant the Location Coordinator role.')
    }
    if (target.tenantId !== grantedBy.tenantId) {
      throw new HttpsError('permission-denied', 'Global Coordinators can only grant roles within their own tenant.')
    }
    return
  }

  throw new HttpsError('permission-denied', 'Not authorized to grant roles.')
}

export async function grantRole(
  uid: string,
  email: string,
  target: Claims,
  grantedByUid: string,
) {
  await auth.setCustomUserClaims(uid, {
    role: target.role,
    tenantId: target.tenantId,
    locationIds: target.locationIds,
    isAssistant: target.isAssistant,
  })

  await db.collection('users').doc(uid).set(
    {
      email,
      role: target.role,
      tenantId: target.tenantId,
      locationIds: target.locationIds,
      isAssistant: target.isAssistant,
      status: 'active',
      invitedBy: grantedByUid,
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )
}

export function normalizeRole(value: unknown): Role {
  if (value === 'superAdmin' || value === 'globalCoordinator' || value === 'locationCoordinator') {
    return value
  }
  throw new HttpsError('invalid-argument', 'role must be one of superAdmin, globalCoordinator, locationCoordinator.')
}
