import { httpsCallable } from 'firebase/functions'
import { functions } from './client'

export const tenantsCreate = httpsCallable<
  { slug: string; name: string; logoUrl?: string },
  { tenantId: string }
>(functions, 'tenantsCreate')

export const tenantsSetVisibility = httpsCallable<
  { tenantId: string; visibility: 'public' | 'hidden' },
  { ok: true }
>(functions, 'tenantsSetVisibility')

export const tenantsSetBlocked = httpsCallable<
  { tenantId: string; status: 'active' | 'blocked' },
  { ok: true }
>(functions, 'tenantsSetBlocked')

export const tenantsUpdateSlug = httpsCallable<{ tenantId: string; slug: string }, { ok: true }>(
  functions,
  'tenantsUpdateSlug',
)

export const invitesCreate = httpsCallable<
  {
    email: string
    role: 'globalCoordinator' | 'locationCoordinator'
    tenantId: string
    locationIds?: string[]
    isAssistant?: boolean
  },
  { ok: true; appliedImmediately: boolean }
>(functions, 'invitesCreate')

export const locationsReserveSlug = httpsCallable<{ tenantId: string; slug: string }, { ok: true }>(
  functions,
  'locationsReserveSlug',
)

export const invitesClaim = httpsCallable<Record<string, never>, { claimed: boolean; role?: string }>(
  functions,
  'invitesClaim',
)

export const rolesAssign = httpsCallable<
  { uid: string; role: string; tenantId: string | null; locationIds?: string[]; isAssistant?: boolean },
  { ok: true }
>(functions, 'rolesAssign')

export const rolesRevoke = httpsCallable<{ uid: string }, { ok: true }>(functions, 'rolesRevoke')
