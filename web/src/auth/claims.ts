export type Role = 'superAdmin' | 'globalCoordinator' | 'locationCoordinator'

export interface Claims {
  role: Role | null
  tenantId: string | null
  locationIds: string[]
  isAssistant: boolean
}

export const EMPTY_CLAIMS: Claims = {
  role: null,
  tenantId: null,
  locationIds: [],
  isAssistant: false,
}

export function parseClaims(raw: Record<string, unknown>): Claims {
  const role = raw.role
  return {
    role: role === 'superAdmin' || role === 'globalCoordinator' || role === 'locationCoordinator' ? role : null,
    tenantId: typeof raw.tenantId === 'string' ? raw.tenantId : null,
    locationIds: Array.isArray(raw.locationIds) ? (raw.locationIds as string[]) : [],
    isAssistant: Boolean(raw.isAssistant),
  }
}
