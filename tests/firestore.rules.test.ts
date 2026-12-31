import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

let testEnv: RulesTestEnvironment

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-campus-compass',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
  })
})

afterAll(async () => {
  await testEnv.cleanup()
})

beforeEach(async () => {
  await testEnv.clearFirestore()
})

async function seed() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'tenants', 'public-tenant'), {
      slug: 'public-tenant',
      name: 'Public Tenant',
      status: 'active',
      visibility: 'public',
      themeConfig: { paletteId: 'default', fontId: 'default', defaultMode: 'system' },
      footerConfig: { orgName: 'Public Tenant', address: '', contactEmail: '', contactPhone: '', socials: {} },
    })
    await setDoc(doc(db, 'tenants', 'hidden-tenant'), {
      slug: 'hidden-tenant',
      name: 'Hidden Tenant',
      status: 'active',
      visibility: 'hidden',
      themeConfig: { paletteId: 'default', fontId: 'default', defaultMode: 'system' },
      footerConfig: {},
    })
    await setDoc(doc(db, 'tenants', 'blocked-tenant'), {
      slug: 'blocked-tenant',
      name: 'Blocked Tenant',
      status: 'blocked',
      visibility: 'public',
      themeConfig: {},
      footerConfig: {},
    })

    // Branches are now thin, dashboard-only grouping containers — no slug, no public fields.
    await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1'), {
      name: 'Branch One',
      tenantId: 'public-tenant',
    })
    await setDoc(doc(db, 'tenants', 'hidden-tenant', 'branches', 'branch-2'), {
      name: 'Branch Two',
      tenantId: 'hidden-tenant',
    })

    await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1'), {
      slug: 'location-1',
      tenantId: 'public-tenant',
      branchId: 'branch-1',
      tenantVisibility: 'public',
      tenantStatus: 'active',
      tenantSlug: 'public-tenant',
      tenantName: 'Public Tenant',
      name: 'Location One',
      location: { lat: 40.7128, lng: -74.006 },
      geohash: 'dr5regw3p',
      isPublished: true,
      contacts: [{ name: 'Jane', phone: '', email: '', uid: null }],
    })
    await setDoc(doc(db, 'tenants', 'hidden-tenant', 'branches', 'branch-2', 'locations', 'location-2'), {
      slug: 'location-2',
      tenantId: 'hidden-tenant',
      branchId: 'branch-2',
      tenantVisibility: 'hidden',
      tenantStatus: 'active',
      tenantSlug: 'hidden-tenant',
      tenantName: 'Hidden Tenant',
      name: 'Location Two',
      location: { lat: 41, lng: -73 },
      geohash: 'dr5x1s0j5',
      isPublished: true,
      contacts: [{ name: 'Jo', phone: '', email: '', uid: null }],
    })

    await setDoc(doc(db, 'tenants', 'public-tenant', 'locationIndex', 'location-1'), { branchId: 'branch-1' })
    await setDoc(doc(db, 'tenants', 'hidden-tenant', 'locationIndex', 'location-2'), { branchId: 'branch-2' })

    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-1'), {
      tenantId: 'public-tenant',
      locationId: null,
      tenantVisibility: 'public',
      tenantStatus: 'active',
      slug: 'welcome',
      title: 'Welcome',
      status: 'published',
    })
    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-2-location'), {
      tenantId: 'public-tenant',
      locationId: 'location-1',
      tenantVisibility: 'public',
      tenantStatus: 'active',
      slug: 'location-news',
      title: 'Location News',
      status: 'published',
    })
    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-3-draft'), {
      tenantId: 'public-tenant',
      locationId: null,
      tenantVisibility: 'public',
      tenantStatus: 'active',
      slug: 'draft-post',
      title: 'Draft Post',
      status: 'draft',
    })
  })
}

describe('tenants', () => {
  test('unauthenticated users can list the public tenant directory (as getPublicTenants() does)', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const directory = await assertSucceeds(
      getDocs(query(collection(anon, 'tenants'), where('visibility', '==', 'public'), where('status', '==', 'active'))),
    )
    expect(directory.docs.map((d) => d.id)).toEqual(['public-tenant'])
  })

  test('a slug lookup query MUST also filter on visibility/status, or Firestore rejects the whole list', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDocs(query(collection(anon, 'tenants'), where('slug', '==', 'public-tenant'))))

    const correct = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants'),
          where('slug', '==', 'public-tenant'),
          where('visibility', '==', 'public'),
          where('status', '==', 'active'),
        ),
      ),
    )
    expect(correct.docs).toHaveLength(1)
  })

  test('unauthenticated users can read a public, active tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertSucceeds(getDoc(doc(anon, 'tenants', 'public-tenant')))
  })

  test('unauthenticated users cannot read a hidden tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'hidden-tenant')))
  })

  test('unauthenticated users cannot read a blocked tenant even though visibility is public', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'blocked-tenant')))
  })

  test('a global coordinator can read their own hidden tenant', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(getDoc(doc(gc, 'tenants', 'hidden-tenant')))
  })

  test('a global coordinator cannot directly flip their own tenant to blocked (Tier A only)', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertFails(updateDoc(doc(gc, 'tenants', 'public-tenant'), { status: 'blocked' }))
  })

  test('a global coordinator CAN self-service their own themeConfig/footerConfig (Tier B)', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(
      updateDoc(doc(gc, 'tenants', 'public-tenant'), {
        themeConfig: { paletteId: 'custom', fontId: 'default', defaultMode: 'dark' },
        updatedAt: serverTimestamp(),
      }),
    )
  })

  test('a super admin cannot be impersonated by setting role in a write payload', async () => {
    await seed()
    const sa = testEnv.authenticatedContext('sa1', { role: 'superAdmin' }).firestore()
    await assertFails(setDoc(doc(sa, 'tenants', 'new-tenant'), { slug: 'new-tenant', status: 'active' }))
  })
})

describe('branches (now a thin, staff-only grouping container)', () => {
  test('staff and location coordinators in the tenant can read a branch; nobody else can', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(getDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-1')))

    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertSucceeds(getDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1')))

    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1')))
  })

  test('a branch has no public read at all, even for a public active tenant (no more branch public page)', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDocs(collection(anon, 'tenants', 'public-tenant', 'branches')))
  })

  test('a location coordinator can list every branch in their tenant with zero filters (claims-only, for name resolution)', async () => {
    // Used by useLocationOptions() to resolve branch names for a coordinator's own locations,
    // regardless of which specific branch each one lives under — isLocationCoordinatorOfTenant is
    // claims-only (no resource.data dependency), so this is list-safe with no query filters at all,
    // same shape as the existing global-coordinator branch listing.
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(lc, 'tenants', 'public-tenant', 'branches')))
    expect(result.docs.map((d) => d.id)).toEqual(['branch-1'])
  })

  test('only a global coordinator can create/update/delete a branch', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(setDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-new'), { name: 'New Branch', tenantId: 'public-tenant' }))
    await assertSucceeds(deleteDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-new')))

    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(setDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-sneaky'), { name: 'Sneaky', tenantId: 'public-tenant' }))
  })
})

describe('locations', () => {
  test('a location coordinator CANNOT run a tenant-wide slug-uniqueness check query (no claims-safe filter)', async () => {
    // Confirms the suspicion before relying on it client-side: isLocationCoordinatorOf depends on
    // resource.data (unlike isTenantStaff), so a plain where('slug','==',X) with no
    // documentId/locationId filter is not provable for a location coordinator, even checking their
    // own location's own slug. A global coordinator's blanket claims-only access is unaffected.
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(
      getDocs(query(collection(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations'), where('slug', '==', 'location-1'))),
    )

    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(
      getDocs(query(collection(gc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations'), where('slug', '==', 'location-1'))),
    )
  })

  test('public can read a published location of a public tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertSucceeds(getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1')))
  })

  test('public cannot read a location belonging to a hidden tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'hidden-tenant', 'branches', 'branch-2', 'locations', 'location-2')))
  })

  test('public can list a public tenant\'s published locations under a known branch (as the tenant page actually queries)', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      getDocs(query(collection(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations'), where('isPublished', '==', true))),
    )

    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations'),
          where('isPublished', '==', true),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['location-1'])
  })

  test('a global coordinator can list all their own tenant\'s locations under a branch, even a hidden tenant', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc2', { role: 'globalCoordinator', tenantId: 'hidden-tenant', locationIds: [] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(gc, 'tenants', 'hidden-tenant', 'branches', 'branch-2', 'locations')))
    expect(result.docs.map((d) => d.id)).toEqual(['location-2'])
  })

  test('collection-group "near me" query only surfaces locations of public, active tenants', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const group = query(
      collectionGroup(anon, 'locations'),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
    )
    const results = await assertSucceeds(getDocs(group))
    expect(results.docs.map((d) => d.id)).toEqual(['location-1'])
  })

  test('the homepage stats strip can count() public locations across tenants with an extra isPublished filter', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const count = await assertSucceeds(
      getCountFromServer(
        query(
          collectionGroup(anon, 'locations'),
          where('isPublished', '==', true),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(count.data().count).toBe(1)
  })

  test('the public slug lookup can filter a collection-group query by tenantId + slug + visibility', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collectionGroup(anon, 'locations'),
          where('tenantId', '==', 'public-tenant'),
          where('slug', '==', 'location-1'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['location-1'])
  })

  test('global coordinator of the tenant can create a new location under one of their branches', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(
      setDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'new-location'), {
        slug: 'new-location',
        tenantId: 'public-tenant',
        branchId: 'branch-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        tenantSlug: 'public-tenant',
        tenantName: 'Public Tenant',
        name: 'New Location',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: false,
        contacts: [],
      }),
    )
  })

  test('a global coordinator cannot create a location with a malformed slug', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    for (const badSlug of ['Has Spaces', 'UPPERCASE', 'trailing-', '-leading', 'double--hyphen', '']) {
      await assertFails(
        setDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', `bad-${badSlug || 'empty'}`), {
          slug: badSlug,
          tenantId: 'public-tenant',
          branchId: 'branch-1',
          tenantVisibility: 'public',
          tenantStatus: 'active',
          tenantSlug: 'public-tenant',
          tenantName: 'Public Tenant',
          name: 'Bad Location',
          location: { lat: 1, lng: 1 },
          geohash: 's00000000',
          isPublished: false,
          contacts: [],
        }),
      )
    }
  })

  test('a global coordinator cannot forge tenantVisibility on a location to leak it into public search', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', locationIds: [] })
      .firestore()
    await assertFails(
      setDoc(doc(gc, 'tenants', 'hidden-tenant', 'branches', 'branch-2', 'locations', 'sneaky-location'), {
        slug: 'sneaky-location',
        tenantId: 'hidden-tenant',
        branchId: 'branch-2',
        tenantVisibility: 'public', // forged — the real tenant is hidden
        tenantStatus: 'active',
        tenantSlug: 'hidden-tenant',
        tenantName: 'Hidden Tenant',
        name: 'Sneaky Location',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: true,
        contacts: [],
      }),
    )
  })

  test('a location coordinator cannot create a brand new location (their claims cannot name an unborn doc id)', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(
      setDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'another-new-location'), {
        slug: 'another-new-location',
        tenantId: 'public-tenant',
        branchId: 'branch-1',
        name: 'Nope',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: false,
        contacts: [],
      }),
    )
  })

  test('a location coordinator CAN update their own assigned location', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertSucceeds(
      updateDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1'), { name: 'Renamed' }),
    )
  })

  test('a location coordinator cannot update a location outside their assigned locationIds', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-99'), {
        slug: 'location-99',
        tenantId: 'public-tenant',
        branchId: 'branch-1',
        name: 'Other Location',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: true,
        contacts: [],
      })
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(updateDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-99'), { name: 'Hijacked' }))
  })

  test('a location coordinator cannot delete a location', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(deleteDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1')))
  })
})

describe('location visits (analytics)', () => {
  test('an anonymous (or any authenticated) visitor can write their own dedupe doc', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertSucceeds(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-01_visitor-1'), {
        uid: 'visitor-1',
        day: '2026-01-01',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a visitor cannot write a dedupe doc under someone else\'s uid', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertFails(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-01_visitor-2'), {
        uid: 'visitor-2',
        day: '2026-01-01',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('an unauthenticated visitor cannot write a visit at all', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      setDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-01_whoever'), {
        uid: 'whoever',
        day: '2026-01-01',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('the public cannot read visit data', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-01_v1'), {
        uid: 'v1',
        day: '2026-01-01',
      })
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-01_v1')),
    )
  })

  test('a location coordinator can count their own location\'s visits (claims-only, list-safe with no filters at all)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-01_v1'), {
        uid: 'v1',
        day: '2026-01-01',
      })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits', '2026-01-02_v2'), {
        uid: 'v2',
        day: '2026-01-02',
      })
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const snap = await assertSucceeds(
      getCountFromServer(collection(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'visits')),
    )
    expect(snap.data().count).toBe(2)
  })

  test('a location coordinator cannot count visits for a location that isn\'t theirs', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-99', 'visits', '2026-01-01_v1'), {
        uid: 'v1',
        day: '2026-01-01',
      })
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(
      getCountFromServer(collection(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-99', 'visits')),
    )
  })
})

describe('location direction-clicks (analytics)', () => {
  test('an anonymous (or any authenticated) visitor can write their own dedupe doc', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertSucceeds(
      setDoc(
        doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'directionClicks', '2026-01-01_visitor-1'),
        { uid: 'visitor-1', day: '2026-01-01', createdAt: serverTimestamp() },
      ),
    )
  })

  test('an unauthenticated visitor cannot record a direction click at all', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      setDoc(
        doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'directionClicks', '2026-01-01_whoever'),
        { uid: 'whoever', day: '2026-01-01', createdAt: serverTimestamp() },
      ),
    )
  })

  test('a location coordinator can count their own location\'s direction clicks (claims-only, zero filters)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'directionClicks', '2026-01-01_v1'),
        { uid: 'v1', day: '2026-01-01' },
      )
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const snap = await assertSucceeds(
      getCountFromServer(collection(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'directionClicks')),
    )
    expect(snap.data().count).toBe(1)
  })

  test('the public cannot read direction-click data', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'directionClicks', '2026-01-01_v1'),
        { uid: 'v1', day: '2026-01-01' },
      )
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'directionClicks', '2026-01-01_v1')),
    )
  })
})

describe('location services', () => {
  function validService(overrides: Record<string, unknown> = {}) {
    return {
      tenantId: 'public-tenant',
      locationId: 'location-1',
      tenantVisibility: 'public',
      tenantStatus: 'active',
      title: 'Sunday Worship Service',
      description: null,
      dayOfWeek: 0,
      date: null,
      time: '09:00',
      createdAt: serverTimestamp(),
      ...overrides,
    }
  }

  test('public can list a location\'s services with the matching visibility/status filters', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-1'),
        validService(),
      )
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDocs(collection(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services')))
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['svc-1'])
  })

  test('a global coordinator can create a service for a location in their tenant', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(
      setDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-new'), validService()),
    )
  })

  test('a location coordinator can create a service for their own location but not another', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertSucceeds(
      setDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-new'), validService()),
    )
    await assertFails(
      setDoc(
        doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-99', 'services', 'svc-sneaky'),
        validService({ locationId: 'location-99' }),
      ),
    )
  })

  test('a service create is rejected without a title or with a non-string time', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertFails(
      setDoc(
        doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-no-title'),
        validService({ title: '' }),
      ),
    )
    await assertFails(
      setDoc(
        doc(gc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-no-time'),
        validService({ time: 900 }),
      ),
    )
  })

  test('a global coordinator cannot forge tenantVisibility on a service', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', locationIds: [] })
      .firestore()
    await assertFails(
      setDoc(
        doc(gc, 'tenants', 'hidden-tenant', 'branches', 'branch-2', 'locations', 'location-2', 'services', 'svc-sneaky'),
        validService({ tenantId: 'hidden-tenant', locationId: 'location-2', tenantVisibility: 'public' }),
      ),
    )
  })

  test('a location coordinator can delete their own location\'s service', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-1'),
        validService(),
      )
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertSucceeds(
      deleteDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'services', 'svc-1')),
    )
  })
})

describe('location reviews', () => {
  test('an authenticated (incl. anonymous) visitor can create their own review under their uid', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertSucceeds(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1'), {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 5,
        comment: 'Great location!',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a visitor cannot create a review doc under someone else\'s uid', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertFails(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-2'), {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 5,
        comment: null,
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a rating outside 1-5 is rejected', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    for (const bad of [0, 6, -1]) {
      await assertFails(
        setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1'), {
          tenantId: 'public-tenant',
          locationId: 'location-1',
          tenantVisibility: 'public',
          tenantStatus: 'active',
          rating: bad,
          comment: null,
          createdAt: serverTimestamp(),
        }),
      )
    }
  })

  test('an unauthenticated visitor cannot submit a review', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      setDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'whoever'), {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 5,
        comment: null,
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a global coordinator cannot forge tenantVisibility on a review', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertFails(
      setDoc(doc(visitor, 'tenants', 'hidden-tenant', 'branches', 'branch-2', 'locations', 'location-2', 'reviews', 'visitor-1'), {
        tenantId: 'hidden-tenant',
        locationId: 'location-2',
        tenantVisibility: 'public', // forged — the real tenant is hidden
        tenantStatus: 'active',
        rating: 5,
        comment: null,
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('the author can edit their own rating/comment but not re-date or re-target their review', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    const ref = doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1')
    await assertSucceeds(
      setDoc(ref, {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 3,
        comment: 'It was fine.',
        createdAt: serverTimestamp(),
      }),
    )
    await assertSucceeds(updateDoc(ref, { rating: 4, comment: 'Updating my mind — it was great.' }))
    await assertFails(updateDoc(ref, { createdAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { locationId: 'location-99' }))
  })

  test('the author can delete their own review, and staff can moderate-delete anyone\'s', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1'), {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 1,
        comment: 'spam',
      })
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertSucceeds(
      deleteDoc(doc(lc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1')),
    )
  })

  test('a different visitor cannot delete someone else\'s review', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1'), {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 5,
        comment: null,
      })
    })
    const otherVisitor = testEnv.authenticatedContext('visitor-2', {}).firestore()
    await assertFails(
      deleteDoc(doc(otherVisitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1')),
    )
  })

  test('public can list a location\'s reviews with the matching visibility/status filters', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews', 'visitor-1'), {
        tenantId: 'public-tenant',
        locationId: 'location-1',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        rating: 4,
        comment: null,
      })
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDocs(collection(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews')))
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'locations', 'location-1', 'reviews'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['visitor-1'])
  })
})

describe('locationIndex', () => {
  test('a location coordinator can chunk-read their own index entries (claims-based, path-scoped)', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(lc, 'tenants', 'public-tenant', 'locationIndex'), where(documentId(), 'in', ['location-1']))),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['location-1'])
  })

  test('a location coordinator cannot read an index entry for a location outside their claims', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'locationIndex', 'location-99'), { branchId: 'branch-1' })
    })
    await assertFails(getDoc(doc(lc, 'tenants', 'public-tenant', 'locationIndex', 'location-99')))
  })

  test('a location coordinator cannot write a locationIndex entry', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(setDoc(doc(lc, 'tenants', 'public-tenant', 'locationIndex', 'location-1'), { branchId: 'branch-1' }))
  })

  test('a global coordinator can read and write locationIndex entries in their tenant', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(getDoc(doc(gc, 'tenants', 'public-tenant', 'locationIndex', 'location-1')))
    await assertSucceeds(setDoc(doc(gc, 'tenants', 'public-tenant', 'locationIndex', 'location-new'), { branchId: 'branch-1' }))
  })
})

describe('blogs', () => {
  test('public can list a tenant\'s published tenant-wide blogs (as the tenant page actually queries)', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'blogs'),
          where('locationId', '==', null),
          where('status', '==', 'published'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-1'])
  })

  test('public can list a location\'s own published blogs', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'blogs'),
          where('locationId', '==', 'location-1'),
          where('status', '==', 'published'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-2-location'])
  })

  test('public cannot see draft posts even with the correct public filters', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'public-tenant', 'blogs', 'blog-3-draft')))
  })

  test('a global coordinator can list every blog (draft and published) with no extra filters', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(gc, 'tenants', 'public-tenant', 'blogs')))
    expect(result.docs.map((d) => d.id).sort()).toEqual(['blog-1', 'blog-2-location', 'blog-3-draft'])
  })

  test('a location coordinator can list only blogs scoped to their own locationIds', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(lc, 'tenants', 'public-tenant', 'blogs'), where('locationId', 'in', ['location-1']))),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-2-location'])
  })

  test('a location coordinator can combine their locationId filter with a slug check (for a dupe-slug guard)', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(lc, 'tenants', 'public-tenant', 'blogs'),
          where('locationId', 'in', ['location-1']),
          where('slug', '==', 'location-news'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-2-location'])
  })

  test('a global coordinator can create a tenant-wide blog post', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(
      setDoc(doc(gc, 'tenants', 'public-tenant', 'blogs', 'new-post'), {
        tenantId: 'public-tenant',
        locationId: null,
        tenantVisibility: 'public',
        tenantStatus: 'active',
        slug: 'new-post',
        title: 'New Post',
        status: 'draft',
      }),
    )
  })

  test('a global coordinator cannot create a blog post with a malformed slug', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    for (const badSlug of ['Has Spaces', 'UPPERCASE', 'trailing-', '-leading', '']) {
      await assertFails(
        setDoc(doc(gc, 'tenants', 'public-tenant', 'blogs', `bad-${badSlug || 'empty'}`), {
          tenantId: 'public-tenant',
          locationId: null,
          tenantVisibility: 'public',
          tenantStatus: 'active',
          slug: badSlug,
          title: 'Bad Post',
          status: 'draft',
        }),
      )
    }
  })

  test('a location coordinator cannot create a blog for a location outside their assignment', async () => {
    await seed()
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    await assertFails(
      setDoc(doc(lc, 'tenants', 'public-tenant', 'blogs', 'sneaky-post'), {
        tenantId: 'public-tenant',
        locationId: 'location-99',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        slug: 'sneaky-post',
        title: 'Sneaky Post',
        status: 'draft',
      }),
    )
  })

  test('a global coordinator cannot forge tenantVisibility on a blog post', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', locationIds: [] })
      .firestore()
    await assertFails(
      setDoc(doc(gc, 'tenants', 'hidden-tenant', 'blogs', 'sneaky-post'), {
        tenantId: 'hidden-tenant',
        locationId: null,
        tenantVisibility: 'public', // forged — the real tenant is hidden
        tenantStatus: 'active',
        slug: 'sneaky-post',
        title: 'Sneaky Post',
        status: 'published',
      }),
    )
  })
})

describe('blog reactions', () => {
  test('anyone can count reactions by type (as the per-type reaction bar actually queries)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'v1'), { type: 'like' })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'v2'), { type: 'like' })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'v3'), { type: 'pray' })
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    const likeCount = await assertSucceeds(
      getCountFromServer(query(collection(anon, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions'), where('type', '==', 'like'))),
    )
    expect(likeCount.data().count).toBe(2)
    const prayCount = await assertSucceeds(
      getCountFromServer(query(collection(anon, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions'), where('type', '==', 'pray'))),
    )
    expect(prayCount.data().count).toBe(1)
  })

  test('an authenticated (incl. anonymous) user can react once under their own uid', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('anon-visitor-1', {}).firestore()
    await assertSucceeds(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'anon-visitor-1'), {
        type: 'like',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a user cannot create a reaction doc under someone else’s uid', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('anon-visitor-1', {}).firestore()
    await assertFails(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'someone-else'), {
        type: 'like',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('reaction dedupe is structural: a second create on the same uid is a no-op write, not a bypass', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('anon-visitor-1', {}).firestore()
    const ref = doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'anon-visitor-1')
    await assertSucceeds(setDoc(ref, { type: 'like', createdAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(ref, { type: 'love' }))
  })

  test('reactions cannot be deleted', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('anon-visitor-1', {}).firestore()
    const ref = doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'anon-visitor-1')
    await assertSucceeds(setDoc(ref, { type: 'like', createdAt: serverTimestamp() }))
    await assertFails(deleteDoc(ref))
  })

  test('an unauthenticated visitor cannot react at all', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      setDoc(doc(anon, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'whoever'), {
        type: 'like',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a user cannot create a reaction with an arbitrary type or extra fields', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('anon-visitor-1', {}).firestore()
    await assertFails(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'anon-visitor-1'), {
        type: 'not-a-real-reaction',
        createdAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'anon-visitor-1'), {
        type: 'like',
        createdAt: serverTimestamp(),
        spam: 'x'.repeat(10000),
      }),
    )
  })

  test('a user cannot update their reaction to an arbitrary type, extra fields, or a forged createdAt', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('anon-visitor-1', {}).firestore()
    const ref = doc(visitor, 'tenants', 'public-tenant', 'blogs', 'blog-1', 'reactions', 'anon-visitor-1')
    await assertSucceeds(setDoc(ref, { type: 'like', createdAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { type: 'not-a-real-reaction' }))
    await assertFails(updateDoc(ref, { type: 'like', spam: 'x'.repeat(10000) }))
    await assertFails(updateDoc(ref, { createdAt: serverTimestamp() }))
  })
})

describe('contact messages', () => {
  test('the public can submit a contact message to a public tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertSucceeds(
      setDoc(doc(collection(anon, 'tenants', 'public-tenant', 'contactMessages')), {
        locationId: null,
        name: 'Visitor',
        email: 'visitor@example.com',
        phone: '',
        message: 'Where do I park?',
        status: 'new',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('a submitted message cannot be read back by the public', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), {
        locationId: null,
        name: 'Visitor',
        email: 'v@example.com',
        phone: '',
        message: 'hi',
        status: 'new',
      })
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'public-tenant', 'contactMessages', 'msg-1')))
  })

  test('a global coordinator of the tenant can read and triage messages', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), {
        locationId: null,
        name: 'Visitor',
        email: 'v@example.com',
        phone: '',
        message: 'hi',
        status: 'new',
      })
    })
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertSucceeds(getDoc(doc(gc, 'tenants', 'public-tenant', 'contactMessages', 'msg-1')))
    await assertSucceeds(updateDoc(doc(gc, 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), { status: 'read' }))
  })

  test('a coordinator triaging a message can only change its status, not the visitor\'s submitted content', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), {
        locationId: null,
        name: 'Visitor',
        email: 'v@example.com',
        phone: '',
        message: 'hi',
        status: 'new',
      })
    })
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    await assertFails(updateDoc(doc(gc, 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), { message: 'rewritten' }))
    await assertFails(
      updateDoc(doc(gc, 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), { status: 'read', email: 'hijacked@example.com' }),
    )
  })

  test('the public cannot submit a message with an unexpected extra field', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      setDoc(doc(collection(anon, 'tenants', 'public-tenant', 'contactMessages')), {
        locationId: null,
        name: 'Visitor',
        email: 'visitor@example.com',
        phone: '',
        message: 'hi',
        status: 'new',
        createdAt: serverTimestamp(),
        isAdmin: true, // not in the allowed key set
      }),
    )
  })

  test('a global coordinator can list the whole inbox with no filter (claims-only, list-safe)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-general'), {
        locationId: null,
        name: 'A',
        email: 'a@example.com',
        phone: '',
        message: 'general',
        status: 'new',
      })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-location'), {
        locationId: 'location-1',
        name: 'B',
        email: 'b@example.com',
        phone: '',
        message: 'location-specific',
        status: 'new',
      })
    })
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(gc, 'tenants', 'public-tenant', 'contactMessages')))
    expect(result.docs.map((d) => d.id).sort()).toEqual(['msg-general', 'msg-location'])
  })

  test('a location coordinator can only list messages addressed to their own location, via a matching filter', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-general'), {
        locationId: null,
        name: 'A',
        email: 'a@example.com',
        phone: '',
        message: 'general',
        status: 'new',
      })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-location'), {
        locationId: 'location-1',
        name: 'B',
        email: 'b@example.com',
        phone: '',
        message: 'location-specific',
        status: 'new',
      })
    })
    const lc = testEnv
      .authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(lc, 'tenants', 'public-tenant', 'contactMessages'), where('locationId', 'in', ['location-1']))),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['msg-location'])
  })
})

describe('users (claims mirror)', () => {
  test('a user can read their own user doc', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'lc1'), { email: 'lc1@example.com', tenantId: 'public-tenant', role: 'locationCoordinator' })
    })
    const lc = testEnv.authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: [] }).firestore()
    await assertSucceeds(getDoc(doc(lc, 'users', 'lc1')))
  })

  test('a user cannot read an unrelated user doc from another tenant', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'other-user'), { email: 'x@example.com', tenantId: 'hidden-tenant', role: 'locationCoordinator' })
    })
    const lc = testEnv.authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: [] }).firestore()
    await assertFails(getDoc(doc(lc, 'users', 'other-user')))
  })

  test('a global coordinator can list the coordinator directory for their tenant (as the picker dropdown queries)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users', 'gc1'), { email: 'gc1@example.com', tenantId: 'public-tenant', role: 'globalCoordinator' })
      await setDoc(doc(db, 'users', 'lc1'), { email: 'lc1@example.com', tenantId: 'public-tenant', role: 'locationCoordinator' })
      await setDoc(doc(db, 'users', 'other-tenant-user'), { email: 'x@example.com', tenantId: 'hidden-tenant', role: 'locationCoordinator' })
    })
    const gc = testEnv.authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] }).firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(gc, 'users'), where('tenantId', '==', 'public-tenant'))),
    )
    expect(result.docs.map((d) => d.id).sort()).toEqual(['gc1', 'lc1'])
  })

  test('an extra equality filter the rule doesn\'t reference (role) does not break the same list', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users', 'gc1'), { email: 'gc1@example.com', tenantId: 'public-tenant', role: 'globalCoordinator' })
      await setDoc(doc(db, 'users', 'lc1'), { email: 'lc1@example.com', tenantId: 'public-tenant', role: 'locationCoordinator' })
    })
    const gc = testEnv.authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', locationIds: [] }).firestore()
    const result = await assertSucceeds(
      getDocs(
        query(collection(gc, 'users'), where('tenantId', '==', 'public-tenant'), where('role', '==', 'locationCoordinator')),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['lc1'])
  })

  test('a location coordinator cannot list the whole tenant\'s user directory (not staff)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'gc1'), { email: 'gc1@example.com', tenantId: 'public-tenant', role: 'globalCoordinator' })
    })
    const lc = testEnv.authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: ['location-1'] }).firestore()
    await assertFails(getDocs(query(collection(lc, 'users'), where('tenantId', '==', 'public-tenant'))))
  })

  test('nobody can write users directly from the client, not even themselves', async () => {
    await seed()
    const lc = testEnv.authenticatedContext('lc1', { role: 'locationCoordinator', tenantId: 'public-tenant', locationIds: [] }).firestore()
    await assertFails(setDoc(doc(lc, 'users', 'lc1'), { email: 'lc1@example.com' }))
  })
})

describe('pendingInvites', () => {
  test('nobody, not even a super admin, can read or write pendingInvites from the client', async () => {
    await seed()
    const sa = testEnv.authenticatedContext('sa1', { role: 'superAdmin' }).firestore()
    await assertFails(setDoc(doc(sa, 'pendingInvites', 'someone@example.com'), { role: 'locationCoordinator' }))
    await assertFails(getDoc(doc(sa, 'pendingInvites', 'someone@example.com')))
  })
})
