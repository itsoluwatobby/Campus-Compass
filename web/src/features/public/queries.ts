import { collection, collectionGroup, getCountFromServer, limit, query, where, getDocs } from 'firebase/firestore'
import { db } from '../../firebase/client'
import type { ThemeConfig } from '../../theming/ThemeProvider'

export interface Tenant {
  id: string
  slug: string
  name: string
  logoUrl: string | null
  visibility: 'public' | 'hidden'
  status: 'active' | 'blocked'
  themeConfig: ThemeConfig
  footerConfig: {
    orgName: string
    address: string
    contactEmail: string
    contactPhone: string
    socials: Record<string, string>
    termsUrl?: string
    privacyUrl?: string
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

export interface PublicBlog {
  id: string
  tenantId: string
  branchId: string | null
  slug: string
  title: string
  coverImageUrl: string | null
  body: string
  category: 'announcement' | 'sermon' | 'newsletter' | 'other'
  status: 'draft' | 'published'
  publishedAt: { toMillis(): number } | null
}

export async function getPublicTenants(): Promise<Tenant[]> {
  const snap = await getDocs(
    query(collection(db, 'tenants'), where('visibility', '==', 'public'), where('status', '==', 'active')),
  )
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tenant, 'id'>) }))
}

/** For the homepage stats strip — same list-safe filters as the "near me" collection-group search. */
export async function getPublicBranchCount(): Promise<number> {
  const snap = await getCountFromServer(
    query(
      collectionGroup(db, 'branches'),
      where('isPublished', '==', true),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
    ),
  )
  return snap.data().count
}

/**
 * Public/anonymous lookup only. Firestore can only grant a `list` query (which is what this is,
 * even though it returns at most one doc) when the rule is provable from the query's OWN filters
 * — it's not enough that the matching tenant happens to be public, the query itself must also
 * filter on visibility/status, or the whole request is rejected regardless of the data. That also
 * means a staff member cannot use this to preview their own hidden tenant via the public URL; the
 * dashboard is the only place that can see a hidden tenant for now.
 */
export async function getTenantBySlug(slug: string): Promise<Tenant | null> {
  const snap = await getDocs(
    query(
      collection(db, 'tenants'),
      where('slug', '==', slug),
      where('visibility', '==', 'public'),
      where('status', '==', 'active'),
      limit(1),
    ),
  )
  const match = snap.docs[0]
  return match ? { id: match.id, ...(match.data() as Omit<Tenant, 'id'>) } : null
}

/** Same list-safety requirement as getTenantBySlug — see comment there. */
export async function getPublishedBranches(tenantId: string): Promise<PublicBranch[]> {
  const snap = await getDocs(
    query(
      collection(db, 'tenants', tenantId, 'branches'),
      where('isPublished', '==', true),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
    ),
  )
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicBranch, 'id'>) }))
}

/** Same list-safety requirement as getTenantBySlug — see comment there. */
export async function getBranchBySlug(tenantId: string, branchSlug: string): Promise<PublicBranch | null> {
  const snap = await getDocs(
    query(
      collection(db, 'tenants', tenantId, 'branches'),
      where('slug', '==', branchSlug),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
      limit(1),
    ),
  )
  const match = snap.docs[0]
  return match ? { id: match.id, ...(match.data() as Omit<PublicBranch, 'id'>) } : null
}

function blogsPublicFilters(tenantId: string) {
  return [
    collection(db, 'tenants', tenantId, 'blogs'),
    where('status', '==', 'published'),
    where('tenantVisibility', '==', 'public'),
    where('tenantStatus', '==', 'active'),
  ] as const
}

/** Tenant-wide posts only (branchId == null). Same list-safety requirement as getTenantBySlug. */
export async function getTenantWideBlogs(tenantId: string): Promise<PublicBlog[]> {
  const [ref, ...filters] = blogsPublicFilters(tenantId)
  const snap = await getDocs(query(ref, where('branchId', '==', null), ...filters))
  return sortByPublishedAtDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicBlog, 'id'>) })))
}

/** A branch's own posts only — combine with getTenantWideBlogs() to show both on a branch page. */
export async function getBranchBlogs(tenantId: string, branchId: string): Promise<PublicBlog[]> {
  const [ref, ...filters] = blogsPublicFilters(tenantId)
  const snap = await getDocs(query(ref, where('branchId', '==', branchId), ...filters))
  return sortByPublishedAtDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicBlog, 'id'>) })))
}

/** Same list-safety requirement as getTenantBySlug — see comment there. */
export async function getBlogBySlug(tenantId: string, slug: string): Promise<PublicBlog | null> {
  const [ref, ...filters] = blogsPublicFilters(tenantId)
  const snap = await getDocs(query(ref, where('slug', '==', slug), ...filters, limit(1)))
  const match = snap.docs[0]
  return match ? { id: match.id, ...(match.data() as Omit<PublicBlog, 'id'>) } : null
}

function sortByPublishedAtDesc(blogs: PublicBlog[]): PublicBlog[] {
  return blogs.sort((a, b) => (b.publishedAt?.toMillis() ?? 0) - (a.publishedAt?.toMillis() ?? 0))
}
