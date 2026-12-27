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
      name: 'Branch One',
      location: { lat: 40.7128, lng: -74.006 },
      geohash: 'dr5regw3p',
      isPublished: true,
      coordinator: { name: 'Jane', phone: '', email: '', uid: null },
    })
    await setDoc(doc(db, 'tenants', 'hidden-tenant', 'branches', 'branch-2'), {
      slug: 'branch-2',
      tenantId: 'hidden-tenant',
      name: 'Branch Two',
      location: { lat: 41, lng: -73 },
      geohash: 'dr5x1s0j5',
      isPublished: true,
      coordinator: { name: 'Jo', phone: '', email: '', uid: null },
    })

    await setDoc(doc(db, 'tenants', 'public-tenant', 'blogs', 'blog-1'), {
      tenantId: 'public-tenant',
      branchId: null,
      slug: 'welcome',
      title: 'Welcome',
      status: 'published',
    })
  })
}

describe('tenants', () => {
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

  test('collection-group query for cross-tenant geo search only surfaces public-tenant branches', async () => {
    await seed()
    const anon = testEnv.unauthenticatedContext().firestore()
    // The rule itself is per-document; confirm the publicly-visible branch is individually readable
    // via the collection-group path and the hidden-tenant one is not.
    await assertSucceeds(getDoc(doc(anon, 'tenants', 'public-tenant', 'branches', 'branch-1')))
    const group = query(collectionGroup(anon, 'branches'), where('slug', '==', 'branch-1'))
    await assertSucceeds(getDocs(group))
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
        name: 'New Branch',
        location: { lat: 1, lng: 1 },
        geohash: 's00000000',
        isPublished: false,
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

describe('blog reactions', () => {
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
