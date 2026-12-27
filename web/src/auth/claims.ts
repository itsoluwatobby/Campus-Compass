export type Role = 'superAdmin' | 'globalCoordinator' | 'branchCoordinator'

export interface Claims {
  role: Role | null
  tenantId: string | null
  branchIds: string[]
  isAssistant: boolean
}

export const EMPTY_CLAIMS: Claims = {
  role: null,
  tenantId: null,
  branchIds: [],
  isAssistant: false,
}

export function parseClaims(raw: Record<string, unknown>): Claims {
  const role = raw.role
  return {
    role: role === 'superAdmin' || role === 'globalCoordinator' || role === 'branchCoordinator' ? role : null,
    tenantId: typeof raw.tenantId === 'string' ? raw.tenantId : null,
    branchIds: Array.isArray(raw.branchIds) ? (raw.branchIds as string[]) : [],
    isAssistant: Boolean(raw.isAssistant),
  }
}
