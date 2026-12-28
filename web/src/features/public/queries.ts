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

export interface DayHours {
  closed: boolean
  open: string // "HH:MM", 24h, interpreted in the visitor's local time (no per-location timezone stored)
  close: string // "HH:MM", 24h
}

/** Index 0 = Sunday ... index 6 = Saturday, matching JS Date#getDay(). Always length 7 when set. */
export type WeeklyHours = DayHours[]

export type CapacityStatus = 'low' | 'moderate' | 'high'

export interface LocationContact {
  name: string
  phone: string
  email: string
  uid: string | null
}

export interface PublicLocation {
  id: string
  tenantId: string
  branchId: string // which Branch (grouping container) this location belongs to
  branchName: string
  slug: string
  name: string
  imageUrl: string | null
  galleryUrls: string[]
  address: string | null
  location: { lat: number; lng: number }
  contacts: LocationContact[]
  isPublished: boolean
  hours: WeeklyHours | null
  capacityStatus: CapacityStatus | null
}

export interface LocationService {
  id: string
  tenantId: string
  locationId: string
  title: string
  description: string | null
  dayOfWeek: number | null // 0 (Sun) - 6 (Sat); null for a one-time event
  date: string | null // "YYYY-MM-DD"; null for a recurring weekly service
  time: string // "HH:MM", 24h
}

export interface LocationReview {
  id: string // == reviewer uid
  rating: number
  comment: string | null
  createdAt: { toMillis(): number } | null
}

export interface PublicBlog {
  id: string
  tenantId: string
  locationId: string | null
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
export async function getPublicLocationCount(): Promise<number> {
  const snap = await getCountFromServer(
    query(
      collectionGroup(db, 'locations'),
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

export interface PublicLocationGroup {
  branchId: string
  branchName: string
  locations: PublicLocation[]
}

/**
 * A single collection-group query, NOT a branch-then-locations fan-out: `branches` is a staff-only
 * collection with no public read rule at all (it has no public page of its own), so an anonymous
 * visitor can never list it to discover which branches exist. `branchName` is denormalized onto
 * every location doc for exactly this reason (same pattern as tenantName/tenantSlug) — it lets this
 * query group results by branch without ever touching `branches` itself. List-safe for the same
 * reason as getLocationBySlug/getPublicLocationCount: provable from each doc's own tenantId/
 * isPublished/tenantVisibility/tenantStatus fields alone.
 */
export async function getPublishedLocations(tenantId: string): Promise<PublicLocationGroup[]> {
  const snap = await getDocs(
    query(
      collectionGroup(db, 'locations'),
      where('tenantId', '==', tenantId),
      where('isPublished', '==', true),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
    ),
  )
  const locations = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicLocation, 'id'>) }))

  const groupsByBranch = new Map<string, PublicLocationGroup>()
  for (const location of locations) {
    const existing = groupsByBranch.get(location.branchId)
    if (existing) {
      existing.locations.push(location)
    } else {
      groupsByBranch.set(location.branchId, { branchId: location.branchId, branchName: location.branchName, locations: [location] })
    }
  }
  return Array.from(groupsByBranch.values())
}

/**
 * The public URL (`/t/:tenantSlug/:locationSlug`) has no branch segment, so which branch a
 * location lives under isn't known upfront — a collection-group query is the only way to find it
 * by slug alone. List-safe: provable from this doc's own `tenantId`/`slug`/visibility fields, the
 * exact same shape as `getTenantBySlug`, just one collection deeper.
 */
export async function getLocationBySlug(tenantId: string, locationSlug: string): Promise<PublicLocation | null> {
  const snap = await getDocs(
    query(
      collectionGroup(db, 'locations'),
      where('tenantId', '==', tenantId),
      where('slug', '==', locationSlug),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
      limit(1),
    ),
  )
  const match = snap.docs[0]
  return match ? { id: match.id, ...(match.data() as Omit<PublicLocation, 'id'>) } : null
}

function blogsPublicFilters(tenantId: string) {
  return [
    collection(db, 'tenants', tenantId, 'blogs'),
    where('status', '==', 'published'),
    where('tenantVisibility', '==', 'public'),
    where('tenantStatus', '==', 'active'),
  ] as const
}

/** Tenant-wide posts only (locationId == null). Same list-safety requirement as getTenantBySlug. */
export async function getTenantWideBlogs(tenantId: string): Promise<PublicBlog[]> {
  const [ref, ...filters] = blogsPublicFilters(tenantId)
  const snap = await getDocs(query(ref, where('locationId', '==', null), ...filters))
  return sortByPublishedAtDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicBlog, 'id'>) })))
}

/** A location's own posts only — combine with getTenantWideBlogs() to show both on a location page. */
export async function getLocationBlogs(tenantId: string, locationId: string): Promise<PublicBlog[]> {
  const [ref, ...filters] = blogsPublicFilters(tenantId)
  const snap = await getDocs(query(ref, where('locationId', '==', locationId), ...filters))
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

function servicesPublicFilters(tenantId: string, branchId: string, locationId: string) {
  return [
    collection(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'services'),
    where('tenantVisibility', '==', 'public'),
    where('tenantStatus', '==', 'active'),
  ] as const
}

/** Same list-safety requirement as getTenantBySlug — see comment there. Sorted client-side: weekly
 * recurring services first (by day, then time), then one-time events (by date). */
export async function getLocationServices(tenantId: string, branchId: string, locationId: string): Promise<LocationService[]> {
  const [ref, ...filters] = servicesPublicFilters(tenantId, branchId, locationId)
  const snap = await getDocs(query(ref, ...filters))
  const services = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LocationService, 'id'>) }))
  return services.sort((a, b) => {
    if (a.dayOfWeek != null && b.dayOfWeek != null) {
      return a.dayOfWeek - b.dayOfWeek || a.time.localeCompare(b.time)
    }
    if (a.dayOfWeek != null) return -1
    if (b.dayOfWeek != null) return 1
    return (a.date ?? '').localeCompare(b.date ?? '') || a.time.localeCompare(b.time)
  })
}

/**
 * Fetches every review for a location (not paginated) so both the displayed list and the average
 * rating come from the same, complete dataset — acceptable at this app's expected per-location
 * review volume, and avoids depending on the Firestore aggregate-query API's exact SDK version.
 */
export async function getLocationReviews(tenantId: string, branchId: string, locationId: string): Promise<LocationReview[]> {
  const snap = await getDocs(
    query(
      collection(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'reviews'),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
    ),
  )
  const reviews = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LocationReview, 'id'>) }))
  return reviews.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
}
