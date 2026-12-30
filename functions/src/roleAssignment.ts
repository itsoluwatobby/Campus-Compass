import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { auth, db } from './admin'
import type { Claims, Role } from './types'

/**
 * Shared by roles-assign and invites-claim. Validates that `grantedBy` is allowed to hand out
 * `target`, then sets custom claims and mirrors them onto users/{uid} in one place so the two
 * can never drift apart.
 *
 * `target.locationIds` is checked against `tenants/{tenantId}/locationIndex/{locationId}` (written
 * once at location-create time — see the comment on that collection in firestore.rules) so a
 * Global Coordinator can't grant a Location Coordinator access to a locationId that doesn't exist
 * or belongs to a different tenant; without this, custom claims would trust an arbitrary
 * client-supplied ID with no server-side ownership check at all.
 */
export async function assertCanGrant(
  grantedBy: Partial<Claims>,
  target: Pick<Claims, 'role' | 'tenantId' | 'locationIds'>,
  options: { skipLocationCheck?: boolean } = {},
) {
  if (grantedBy.role === 'superAdmin') return // unrestricted

  if (grantedBy.role === 'globalCoordinator') {
    if (target.role !== 'locationCoordinator') {
      throw new HttpsError('permission-denied', 'Global Coordinators can only grant the Location Coordinator role.')
    }
    if (target.tenantId !== grantedBy.tenantId) {
      throw new HttpsError('permission-denied', 'Global Coordinators can only grant roles within their own tenant.')
    }
    // Skipped when revoking an existing grant: a location referenced by an already-granted
    // claim may have since been deleted, and that must never block the (unrelated) ability to
    // revoke access — the ownership check only matters when newly granting/expanding access.
    if (!options.skipLocationCheck && target.locationIds.length > 0) {
      const checks = await Promise.all(
        target.locationIds.map((locationId) =>
          db.collection('tenants').doc(target.tenantId!).collection('locationIndex').doc(locationId).get(),
        ),
      )
      if (checks.some((snap) => !snap.exists)) {
        throw new HttpsError('invalid-argument', 'One or more locations do not belong to this tenant.')
      }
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
