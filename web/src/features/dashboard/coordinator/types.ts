import type { CapacityStatus, LocationContact, WeeklyHours } from '../../public/queries'

export type {
  CapacityStatus,
  DayHours,
  LocationContact,
  LocationReview,
  LocationService,
  WeeklyHours,
} from '../../public/queries'

/** A dashboard-only grouping container — no slug, no geo, no public page of its own. */
export interface Branch {
  id: string
  tenantId: string
  name: string
}

export interface Location {
  id: string
  tenantId: string
  branchId: string
  slug: string
  name: string
  imageUrl: string | null
  galleryUrls: string[]
  location: { lat: number; lng: number }
  address: string | null
  contacts: LocationContact[]
  isPublished: boolean
  hours: WeeklyHours | null
  capacityStatus: CapacityStatus | null
  // Denormalized from the parent tenant so the public cross-tenant "near me" collection-group
  // query can filter on the location doc alone — Firestore can't grant a `list` rule that depends
  // on a get() to a different document. Kept in sync by tenantsSetVisibility/tenantsSetBlocked.
  tenantVisibility: 'public' | 'hidden'
  tenantStatus: 'active' | 'blocked'
  tenantSlug: string
  tenantName: string
}

export interface CoordinatorOption {
  uid: string
  name: string
  email: string
  phone?: string
}
