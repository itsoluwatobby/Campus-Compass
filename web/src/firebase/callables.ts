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
