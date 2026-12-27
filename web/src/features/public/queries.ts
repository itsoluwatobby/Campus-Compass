import { collection, limit, query, where, getDocs } from 'firebase/firestore'
import { db } from '../../firebase/client'

export interface Tenant {
  id: string
  slug: string
  name: string
  logoUrl: string | null
  visibility: 'public' | 'hidden'
  status: 'active' | 'blocked'
  footerConfig: {
    orgName: string
    address: string
    contactEmail: string
    contactPhone: string
    socials: Record<string, string>
  }
}

export interface PublicBranch {
  id: string
  tenantId: string
  slug: string
  name: string
  imageUrl: string | null
  address: string | null
  location: { lat: number; lng: number }
  coordinator: { name: string; phone: string; email: string; uid: string | null }
  isPublished: boolean
}

export async function getPublicTenants(): Promise<Tenant[]> {
  const snap = await getDocs(
    query(collection(db, 'tenants'), where('visibility', '==', 'public'), where('status', '==', 'active')),
  )
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tenant, 'id'>) }))
}

export async function getTenantBySlug(slug: string): Promise<Tenant | null> {
  const snap = await getDocs(query(collection(db, 'tenants'), where('slug', '==', slug), limit(1)))
  const match = snap.docs[0]
  return match ? { id: match.id, ...(match.data() as Omit<Tenant, 'id'>) } : null
}

export async function getPublishedBranches(tenantId: string): Promise<PublicBranch[]> {
  const snap = await getDocs(
    query(collection(db, 'tenants', tenantId, 'branches'), where('isPublished', '==', true)),
  )
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicBranch, 'id'>) }))
}

export async function getBranchBySlug(tenantId: string, branchSlug: string): Promise<PublicBranch | null> {
  const snap = await getDocs(
    query(collection(db, 'tenants', tenantId, 'branches'), where('slug', '==', branchSlug), limit(1)),
  )
  const match = snap.docs[0]
  return match ? { id: match.id, ...(match.data() as Omit<PublicBranch, 'id'>) } : null
}
