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

    await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1'), {
      slug: 'branch-1',
      tenantId: 'public-tenant',
      tenantVisibility: 'public',
      tenantStatus: 'active',
      tenantSlug: 'public-tenant',
      tenantName: 'Public Tenant',
      name: 'Branch One',
      location: { lat: 40.7128, lng: -74.006 },
      geohash: 'dr5regw3p',
      isPublished: true,
      coordinator: { name: 'Jane', phone: '', email: '', uid: null },
    })
    await setDoc(doc(db, 'tenants', 'hidden-tenant', 'branches', 'branch-2'), {
      slug: 'branch-2',
      tenantId: 'hidden-tenant',
      tenantVisibility: 'hidden',
      tenantStatus: 'active',
      tenantSlug: 'hidden-tenant',
      tenantName: 'Hidden Tenant',
      name: 'Branch Two',
      location: { lat: 41, lng: -73 },
      geohash: 'dr5x1s0j5',
      isPublished: true,
      coordinator: { name: 'Jo', phone: '', email: '', uid: null },
    })

    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-1'), {
      tenantId: 'public-tenant',
      branchId: null,
      tenantVisibility: 'public',
      tenantStatus: 'active',
      slug: 'welcome',
      title: 'Welcome',
      status: 'published',
    })
    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-2-branch'), {
      tenantId: 'public-tenant',
      branchId: 'branch-1',
      tenantVisibility: 'public',
      tenantStatus: 'active',
      slug: 'branch-news',
      title: 'Branch News',
      status: 'published',
    })
    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-3-draft'), {
      tenantId: 'public-tenant',
      branchId: null,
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
    // Firestore proves a `list` rule from the query's own filters, not from what the data happens
    // to be — it's not per-document. A slug-only filter can't prove the rule holds (even though
    // this specific doc IS public), so it's rejected outright. This is exactly the shape of bug
    // the collection-group fix taught us to check for, and getTenantBySlug() was fixed to match.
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
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', branchIds: [] })
      .firestore()
    await assertSucceeds(getDoc(doc(gc, 'tenants', 'hidden-tenant')))
  })

  test('a global coordinator cannot directly flip their own tenant to blocked (Tier A only)', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    await assertFails(updateDoc(doc(gc, 'tenants', 'public-tenant'), { status: 'blocked' }))
  })

  test('a global coordinator CAN self-service their own themeConfig/footerConfig (Tier B)', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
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
    // No client write path exists for tenant creation/status at all, superAdmin included.
    const sa = testEnv.authenticatedContext('sa1', { role: 'superAdmin' }).firestore()
    await assertFails(setDoc(doc(sa, 'tenants', 'new-tenant'), { slug: 'new-tenant', status: 'active' }))
  })
})

describe('branches', () => {
  test('a branch coordinator CANNOT run a tenant-wide slug-uniqueness check query (no claims-safe filter)', async () => {
    // Confirms the suspicion before relying on it client-side: isBranchCoordinatorOf depends on
    // resource.data (unlike isTenantStaff), so a plain where('slug','==',X) with no
    // documentId/branchId filter is not provable for a branch coordinator, even checking their
    // own branch's own slug. A global coordinator's blanket claims-only access is unaffected.
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertFails(getDocs(query(collection(bc, 'tenants', 'public-tenant', 'branches'), where('slug', '==', 'branch-1'))))

    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    await assertSucceeds(getDocs(query(collection(gc, 'tenants', 'public-tenant', 'branches'), where('slug', '==', 'branch-1'))))
  })


  test('public can read a published branch of a public tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertSucceeds(getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1')))
  })

  test('public cannot read a branch belonging to a hidden tenant', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'hidden-tenant', 'branches', 'branch-2')))
  })

  test('public can list a public tenant\'s published branches (as the tenant page actually queries)', async () => {
    // getPublishedBranches() runs `where('isPublished','==',true)` scoped to one tenant — a
    // `list`, not a `get`. Filtering on isPublished alone isn't enough to prove the rule (which
    // depends on tenantVisibility/tenantStatus) — those must be in the query's own where()s too,
    // same lesson as the collection-group and tenant-by-slug cases above.
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      getDocs(query(collection(anon, 'tenants', 'public-tenant', 'branches'), where('isPublished', '==', true))),
    )

    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'branches'),
          where('isPublished', '==', true),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['branch-1'])
  })

  test('a global coordinator can list all their own tenant\'s branches, even a hidden tenant', async () => {
    // BranchesPage's dashboard listing — also a `list`, staff access must stay get()-free too.
    await seed()
    const gc = testEnv
      .authenticatedContext('gc2', { role: 'globalCoordinator', tenantId: 'hidden-tenant', branchIds: [] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(gc, 'tenants', 'hidden-tenant', 'branches')))
    expect(result.docs.map((d) => d.id)).toEqual(['branch-2'])
  })

  test('collection-group "near me" query only surfaces branches of public, active tenants', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    // Must mirror the rule's own filters exactly — Firestore can only grant a `list` request when
    // it can prove every result satisfies the rule from the query's filters themselves (it does
    // NOT evaluate list rules per-document after the fact the way `get` is evaluated).
    const group = query(
      collectionGroup(anon, 'branches'),
      where('tenantVisibility', '==', 'public'),
      where('tenantStatus', '==', 'active'),
    )
    const results = await assertSucceeds(getDocs(group))
    expect(results.docs.map((d) => d.id)).toEqual(['branch-1'])
  })

  test('the homepage stats strip can count() public branches across tenants with an extra isPublished filter', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const count = await assertSucceeds(
      getCountFromServer(
        query(
          collectionGroup(anon, 'branches'),
          where('isPublished', '==', true),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(count.data().count).toBe(1)
  })

  test('global coordinator of the tenant can create a new branch', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    await assertSucceeds(
      setDoc(doc(gc, 'tenants', 'public-tenant', 'branches', 'new-branch'), {
        slug: 'new-branch',
        tenantId: 'public-tenant',
        tenantVisibility: 'public',
        tenantStatus: 'active',
        tenantSlug: 'public-tenant',
        tenantName: 'Public Tenant',
        name: 'New Branch',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: false,
        coordinator: { name: '', phone: '', email: '', uid: null },
      }),
    )
  })

  test('a global coordinator cannot create a branch with a malformed slug', async () => {
    // Only the Vite form's HTML `pattern` attribute enforced this before — trivially bypassable
    // by any direct write (a different client, a bug, a future dashboard feature). The rule is
    // the actual trust boundary.
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    for (const badSlug of ['Has Spaces', 'UPPERCASE', 'trailing-', '-leading', 'double--hyphen', '']) {
      await assertFails(
        setDoc(doc(gc, 'tenants', 'public-tenant', 'branches', `bad-${badSlug || 'empty'}`), {
          slug: badSlug,
          tenantId: 'public-tenant',
          tenantVisibility: 'public',
          tenantStatus: 'active',
          tenantSlug: 'public-tenant',
          tenantName: 'Public Tenant',
          name: 'Bad Branch',
          location: { lat: 1, lng: 1 },
          geohash: 's00000000',
          isPublished: false,
          coordinator: { name: '', phone: '', email: '', uid: null },
        }),
      )
    }
  })

  test('a global coordinator cannot forge tenantVisibility on a branch to leak it into public search', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', branchIds: [] })
      .firestore()
    await assertFails(
      setDoc(doc(gc, 'tenants', 'hidden-tenant', 'branches', 'sneaky-branch'), {
        slug: 'sneaky-branch',
        tenantId: 'hidden-tenant',
        tenantVisibility: 'public', // forged — the real tenant is hidden
        tenantStatus: 'active',
        tenantSlug: 'hidden-tenant',
        tenantName: 'Hidden Tenant',
        name: 'Sneaky Branch',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: true,
        coordinator: { name: '', phone: '', email: '', uid: null },
      }),
    )
  })

  test('a branch coordinator cannot create a brand new branch (their claims cannot name an unborn doc id)', async () => {
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertFails(
      setDoc(doc(bc, 'tenants', 'public-tenant', 'branches', 'another-new-branch'), {
        slug: 'another-new-branch',
        tenantId: 'public-tenant',
        name: 'Nope',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: false,
        coordinator: { name: '', phone: '', email: '', uid: null },
      }),
    )
  })

  test('a branch coordinator CAN update their own assigned branch', async () => {
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertSucceeds(updateDoc(doc(bc, 'tenants', 'public-tenant', 'branches', 'branch-1'), { name: 'Renamed' }))
  })

  test('a branch coordinator cannot update a branch outside their assigned branchIds', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-99'), {
        slug: 'branch-99',
        tenantId: 'public-tenant',
        name: 'Other Branch',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: true,
        coordinator: { name: '', phone: '', email: '', uid: null },
      })
    })
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertFails(updateDoc(doc(bc, 'tenants', 'public-tenant', 'branches', 'branch-99'), { name: 'Hijacked' }))
  })

  test('a branch coordinator cannot delete a branch', async () => {
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertFails(deleteDoc(doc(bc, 'tenants', 'public-tenant', 'branches', 'branch-1')))
  })
})

describe('branch visits (analytics)', () => {
  test('an anonymous (or any authenticated) visitor can write their own dedupe doc', async () => {
    await seed()
    const visitor = testEnv.authenticatedContext('visitor-1', {}).firestore()
    await assertSucceeds(
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-01_visitor-1'), {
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
      setDoc(doc(visitor, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-01_visitor-2'), {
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
      setDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-01_whoever'), {
        uid: 'whoever',
        day: '2026-01-01',
        createdAt: serverTimestamp(),
      }),
    )
  })

  test('the public cannot read visit data', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-01_v1'), {
        uid: 'v1',
        day: '2026-01-01',
      })
    })
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-01_v1')))
  })

  test('a branch coordinator can count their own branch\'s visits (claims-only, list-safe with no filters at all)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-01_v1'), {
        uid: 'v1',
        day: '2026-01-01',
      })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits', '2026-01-02_v2'), {
        uid: 'v2',
        day: '2026-01-02',
      })
    })
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    const snap = await assertSucceeds(
      getCountFromServer(collection(bc, 'tenants', 'public-tenant', 'branches', 'branch-1', 'visits')),
    )
    expect(snap.data().count).toBe(2)
  })

  test('a branch coordinator cannot count visits for a branch that isn\'t theirs', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'branches', 'branch-99', 'visits', '2026-01-01_v1'), {
        uid: 'v1',
        day: '2026-01-01',
      })
    })
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertFails(getCountFromServer(collection(bc, 'tenants', 'public-tenant', 'branches', 'branch-99', 'visits')))
  })
})

describe('blogs', () => {
  test('public can list a tenant\'s published tenant-wide blogs (as the tenant page actually queries)', async () => {
    // Mirrors the getPublicTenants/getPublishedBranches lesson: the query's own where() clauses
    // must match the rule's resource.data checks exactly, or Firestore rejects the whole `list`.
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'blogs'),
          where('branchId', '==', null),
          where('status', '==', 'published'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-1'])
  })

  test('public can list a branch\'s own published blogs', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(anon, 'tenants', 'public-tenant', 'blogs'),
          where('branchId', '==', 'branch-1'),
          where('status', '==', 'published'),
          where('tenantVisibility', '==', 'public'),
          where('tenantStatus', '==', 'active'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-2-branch'])
  })

  test('public cannot see draft posts even with the correct public filters', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'tenants', 'public-tenant', 'blogs', 'blog-3-draft')))
  })

  test('a global coordinator can list every blog (draft and published) with no extra filters', async () => {
    // Staff access is claims-only (isTenantStaff), so unlike the public case it's list-safe
    // without needing to mirror any resource.data filter in the query.
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(gc, 'tenants', 'public-tenant', 'blogs')))
    expect(result.docs.map((d) => d.id).sort()).toEqual(['blog-1', 'blog-2-branch', 'blog-3-draft'])
  })

  test('a branch coordinator can list only blogs scoped to their own branchIds', async () => {
    // Unlike staff, this disjunct DOES depend on resource.data.branchId, so the query must filter
    // on branchId explicitly (an 'in' matching their claims) for Firestore to prove it.
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(bc, 'tenants', 'public-tenant', 'blogs'), where('branchId', 'in', ['branch-1']))),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-2-branch'])
  })

  test('a branch coordinator can combine their branchId filter with a slug check (for a dupe-slug guard)', async () => {
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(
        query(
          collection(bc, 'tenants', 'public-tenant', 'blogs'),
          where('branchId', 'in', ['branch-1']),
          where('slug', '==', 'branch-news'),
        ),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['blog-2-branch'])
  })

  test('a global coordinator can create a tenant-wide blog post', async () => {
    await seed()
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    await assertSucceeds(
      setDoc(doc(gc, 'tenants', 'public-tenant', 'blogs', 'new-post'), {
        tenantId: 'public-tenant',
        branchId: null,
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
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    for (const badSlug of ['Has Spaces', 'UPPERCASE', 'trailing-', '-leading', '']) {
      await assertFails(
        setDoc(doc(gc, 'tenants', 'public-tenant', 'blogs', `bad-${badSlug || 'empty'}`), {
          tenantId: 'public-tenant',
          branchId: null,
          tenantVisibility: 'public',
          tenantStatus: 'active',
          slug: badSlug,
          title: 'Bad Post',
          status: 'draft',
        }),
      )
    }
  })

  test('a branch coordinator cannot create a blog for a branch outside their assignment', async () => {
    await seed()
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    await assertFails(
      setDoc(doc(bc, 'tenants', 'public-tenant', 'blogs', 'sneaky-post'), {
        tenantId: 'public-tenant',
        branchId: 'branch-99',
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
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'hidden-tenant', branchIds: [] })
      .firestore()
    await assertFails(
      setDoc(doc(gc, 'tenants', 'hidden-tenant', 'blogs', 'sneaky-post'), {
        tenantId: 'hidden-tenant',
        branchId: null,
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
    // update (not create) to the same doc should still succeed for the owning uid...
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
    // create validates `type` is one of the allowed enum values — update must too, or a visitor
    // can create validly then immediately overwrite it with anything once the doc exists.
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
        branchId: null,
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
        branchId: null,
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
        branchId: null,
        name: 'Visitor',
        email: 'v@example.com',
        phone: '',
        message: 'hi',
        status: 'new',
      })
    })
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    await assertSucceeds(getDoc(doc(gc, 'tenants', 'public-tenant', 'contactMessages', 'msg-1')))
    await assertSucceeds(updateDoc(doc(gc, 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), { status: 'read' }))
  })

  test('a coordinator triaging a message can only change its status, not the visitor\'s submitted content', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'tenants', 'public-tenant', 'contactMessages', 'msg-1'), {
        branchId: null,
        name: 'Visitor',
        email: 'v@example.com',
        phone: '',
        message: 'hi',
        status: 'new',
      })
    })
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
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
        branchId: null,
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
        branchId: null,
        name: 'A',
        email: 'a@example.com',
        phone: '',
        message: 'general',
        status: 'new',
      })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-branch'), {
        branchId: 'branch-1',
        name: 'B',
        email: 'b@example.com',
        phone: '',
        message: 'branch-specific',
        status: 'new',
      })
    })
    const gc = testEnv
      .authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] })
      .firestore()
    const result = await assertSucceeds(getDocs(collection(gc, 'tenants', 'public-tenant', 'contactMessages')))
    expect(result.docs.map((d) => d.id).sort()).toEqual(['msg-branch', 'msg-general'])
  })

  test('a branch coordinator can only list messages addressed to their own branch, via a matching filter', async () => {
    // This disjunct DOES depend on resource.data.branchId, so (like blogs) the query must filter
    // on branchId explicitly to be provable — and tenant-wide (branchId: null) messages are never
    // visible to a branch coordinator, by design: general inquiries go to the global coordinator.
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-general'), {
        branchId: null,
        name: 'A',
        email: 'a@example.com',
        phone: '',
        message: 'general',
        status: 'new',
      })
      await setDoc(doc(db, 'tenants', 'public-tenant', 'contactMessages', 'msg-branch'), {
        branchId: 'branch-1',
        name: 'B',
        email: 'b@example.com',
        phone: '',
        message: 'branch-specific',
        status: 'new',
      })
    })
    const bc = testEnv
      .authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] })
      .firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(bc, 'tenants', 'public-tenant', 'contactMessages'), where('branchId', 'in', ['branch-1']))),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['msg-branch'])
  })
})

describe('users (claims mirror)', () => {
  test('a user can read their own user doc', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'bc1'), { email: 'bc1@example.com', tenantId: 'public-tenant', role: 'branchCoordinator' })
    })
    const bc = testEnv.authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: [] }).firestore()
    await assertSucceeds(getDoc(doc(bc, 'users', 'bc1')))
  })

  test('a user cannot read an unrelated user doc from another tenant', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'other-user'), { email: 'x@example.com', tenantId: 'hidden-tenant', role: 'branchCoordinator' })
    })
    const bc = testEnv.authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: [] }).firestore()
    await assertFails(getDoc(doc(bc, 'users', 'other-user')))
  })

  test('a global coordinator can list the coordinator directory for their tenant (as the picker dropdown queries)', async () => {
    // isGlobalCoordinatorOf(resource.data.tenantId) depends on resource.data, so (unlike the
    // staff-only disjuncts elsewhere) the query must filter on tenantId exactly, same lesson as
    // blogs/contactMessages — this is the query BranchesPage/BlogsPage already run for the
    // coordinator-picker dropdown, now actually verified rather than assumed.
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users', 'gc1'), { email: 'gc1@example.com', tenantId: 'public-tenant', role: 'globalCoordinator' })
      await setDoc(doc(db, 'users', 'bc1'), { email: 'bc1@example.com', tenantId: 'public-tenant', role: 'branchCoordinator' })
      await setDoc(doc(db, 'users', 'other-tenant-user'), { email: 'x@example.com', tenantId: 'hidden-tenant', role: 'branchCoordinator' })
    })
    const gc = testEnv.authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] }).firestore()
    const result = await assertSucceeds(
      getDocs(query(collection(gc, 'users'), where('tenantId', '==', 'public-tenant'))),
    )
    expect(result.docs.map((d) => d.id).sort()).toEqual(['bc1', 'gc1'])
  })

  test('an extra equality filter the rule doesn\'t reference (role) does not break the same list', async () => {
    // Confirms RolesPage's actual query — adding `where('role','==','branchCoordinator')` on top
    // of the already-provable tenantId filter is harmless; only a MISSING required filter breaks
    // list-safety, not an extra unrelated one.
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users', 'gc1'), { email: 'gc1@example.com', tenantId: 'public-tenant', role: 'globalCoordinator' })
      await setDoc(doc(db, 'users', 'bc1'), { email: 'bc1@example.com', tenantId: 'public-tenant', role: 'branchCoordinator' })
    })
    const gc = testEnv.authenticatedContext('gc1', { role: 'globalCoordinator', tenantId: 'public-tenant', branchIds: [] }).firestore()
    const result = await assertSucceeds(
      getDocs(
        query(collection(gc, 'users'), where('tenantId', '==', 'public-tenant'), where('role', '==', 'branchCoordinator')),
      ),
    )
    expect(result.docs.map((d) => d.id)).toEqual(['bc1'])
  })

  test('a branch coordinator cannot list the whole tenant\'s user directory (not staff)', async () => {
    await seed()
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'gc1'), { email: 'gc1@example.com', tenantId: 'public-tenant', role: 'globalCoordinator' })
    })
    const bc = testEnv.authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: ['branch-1'] }).firestore()
    await assertFails(getDocs(query(collection(bc, 'users'), where('tenantId', '==', 'public-tenant'))))
  })

  test('nobody can write users directly from the client, not even themselves', async () => {
    await seed()
    const bc = testEnv.authenticatedContext('bc1', { role: 'branchCoordinator', tenantId: 'public-tenant', branchIds: [] }).firestore()
    await assertFails(setDoc(doc(bc, 'users', 'bc1'), { email: 'bc1@example.com' }))
  })
})

describe('pendingInvites', () => {
  test('nobody, not even a super admin, can read or write pendingInvites from the client', async () => {
    await seed()
    const sa = testEnv.authenticatedContext('sa1', { role: 'superAdmin' }).firestore()
    await assertFails(setDoc(doc(sa, 'pendingInvites', 'someone@example.com'), { role: 'branchCoordinator' }))
    await assertFails(getDoc(doc(sa, 'pendingInvites', 'someone@example.com')))
  })
})
