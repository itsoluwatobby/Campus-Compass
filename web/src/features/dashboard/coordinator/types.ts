export interface Branch {
  id: string
  tenantId: string
  slug: string
  name: string
  imageUrl: string | null
  location: { lat: number; lng: number }
  address: string | null
  coordinator: { name: string; phone: string; email: string; uid: string | null }
  isPublished: boolean
  // Denormalized from the parent tenant so the public cross-tenant "near me" collection-group
  // query can filter on the branch doc alone — Firestore can't grant a `list` rule that depends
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
