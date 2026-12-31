import type { CallableRequest } from 'firebase-functions/v2/https'
import { HttpsError } from 'firebase-functions/v2/https'
import type { Claims, Role } from './types'

/** Pulls the caller's claims off the verified ID token. Never trust request.data for authority. */
export function callerClaims(request: CallableRequest): Partial<Claims> {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in required.')
  }
  const token = request.auth.token
  return {
    role: token.role as Role | undefined,
    tenantId: (token.tenantId as string | null | undefined) ?? null,
    locationIds: (token.locationIds as string[] | undefined) ?? [],
    isAssistant: Boolean(token.isAssistant),
  }
}

export function requireSuperAdmin(request: CallableRequest): string {
  const claims = callerClaims(request)
  if (claims.role !== 'superAdmin') {
    throw new HttpsError('permission-denied', 'Super Admin only.')
  }
  return request.auth!.uid
}

/** Super Admin can act on any tenant; a Global Coordinator only on their own. */
export function requireTenantAuthority(request: CallableRequest, tenantId: string): string {
  const claims = callerClaims(request)
  if (claims.role === 'superAdmin') return request.auth!.uid
  if (claims.role === 'globalCoordinator' && claims.tenantId === tenantId) {
    return request.auth!.uid
  }
  throw new HttpsError('permission-denied', 'Not authorized for this tenant.')
}
