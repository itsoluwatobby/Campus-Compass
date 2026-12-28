// End-to-end test of the Cloud Functions callables against the Firebase Emulator Suite
// (Auth + Firestore + Functions) — no real Firebase project or login required because the
// project id is "demo-"-prefixed, which the emulators treat as offline-only.
import { type FirebaseApp, deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInWithCustomToken } from 'firebase/auth'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { connectFirestoreEmulator, doc, getDoc, getFirestore } from 'firebase/firestore'
import { cert, deleteApp as deleteAdminApp, getApps as getAdminApps, initializeApp as initAdminApp } from 'firebase-admin/app'
import { getAuth as getAdminAuth } from 'firebase-admin/auth'
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'

const PROJECT_ID = 'demo-campus-compass'
const EMULATOR_HOST = '127.0.0.1'

process.env.FIRESTORE_EMULATOR_HOST = `${EMULATOR_HOST}:8080`
process.env.FIREBASE_AUTH_EMULATOR_HOST = `${EMULATOR_HOST}:9099`

const adminApp = initAdminApp({ projectId: PROJECT_ID })
const adminAuth = getAdminAuth(adminApp)
const adminDb = getAdminFirestore(adminApp)

const clientApps: FirebaseApp[] = []

async function createActor(name: string, uid: string, claims: Record<string, unknown> | null) {
  const app = initializeApp({ apiKey: 'fake-api-key', projectId: PROJECT_ID }, name)
  clientApps.push(app)

  const auth = getAuth(app)
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true })
  const functions = getFunctions(app)
  connectFunctionsEmulator(functions, EMULATOR_HOST, 5001)
  const firestore = getFirestore(app)
  connectFirestoreEmulator(firestore, EMULATOR_HOST, 8080)

  try {
    await adminAuth.createUser({ uid, email: `${uid}@example.com` })
  } catch {
    // already exists from a previous test in this run — fine, just update claims below
  }
  await adminAuth.setCustomUserClaims(uid, claims)

  const customToken = await adminAuth.createCustomToken(uid)
  await signInWithCustomToken(auth, customToken)

  return { app, auth, functions, firestore, uid }
}

/**
 * httpsCallable() rejections are FunctionsError objects whose `.message` is just the custom
 * message passed to HttpsError server-side (e.g. "Super Admin only.") — the status lives on
 * `.code` (e.g. "permission-denied"), not embedded in the message text. Asserting against
 * `.message` directly is a trap: it looks like it works until someone changes a message string.
 */
async function expectCallableErrorCode(promise: Promise<unknown>, expectedCode: string) {
  try {
    await promise
    expect.unreachable('expected the callable to reject')
  } catch (err) {
    expect((err as { code?: string }).code).toBe(`functions/${expectedCode}`)
  }
}

async function resetEmulators() {
  await fetch(`http://${EMULATOR_HOST}:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE',
  })
  await fetch(`http://${EMULATOR_HOST}:9099/emulator/v1/projects/${PROJECT_ID}/accounts`, { method: 'DELETE' })
}

beforeAll(async () => {
  await resetEmulators()
})

afterEach(async () => {
  await Promise.all(clientApps.splice(0).map((app) => deleteApp(app)))
  await resetEmulators()
})

afterAll(async () => {
  await deleteAdminApp(adminApp)
})

describe('tenants-* callables', () => {
  test('a Super Admin can create a tenant, then block it and change its visibility', async () => {
    const superAdmin = await createActor('super-admin-1', 'super-1', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })

    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    const created = await createTenant({ slug: 'test-church', name: 'Test Church' })
    expect(created.data.tenantId).toBeTruthy()

    const tenantSnap = await getDoc(doc(superAdmin.firestore, 'tenants', created.data.tenantId))
    expect(tenantSnap.data()?.status).toBe('active')
    expect(tenantSnap.data()?.visibility).toBe('hidden')

    const setBlocked = httpsCallable(superAdmin.functions, 'tenantsSetBlocked')
    await setBlocked({ tenantId: created.data.tenantId, status: 'blocked' })
    const afterBlock = await getDoc(doc(superAdmin.firestore, 'tenants', created.data.tenantId))
    expect(afterBlock.data()?.status).toBe('blocked')

    const setVisibility = httpsCallable(superAdmin.functions, 'tenantsSetVisibility')
    await setVisibility({ tenantId: created.data.tenantId, visibility: 'public' })
    const afterVisibility = await getDoc(doc(superAdmin.firestore, 'tenants', created.data.tenantId))
    expect(afterVisibility.data()?.visibility).toBe('public')
  })

  test('rejects duplicate slugs', async () => {
    const superAdmin = await createActor('super-admin-dup', 'super-dup', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    await createTenant({ slug: 'dup-church', name: 'Dup Church' })
    await expect(createTenant({ slug: 'dup-church', name: 'Dup Church Again' })).rejects.toThrow()
  })

  test('a Global Coordinator can rename their own tenant\'s slug, and it cascades to locations', async () => {
    const superAdmin = await createActor('super-admin-slug', 'super-slug', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    const { data: tenant } = await createTenant({ slug: 'old-slug', name: 'Slug Tenant' })

    // Seed a branch + location directly via the Admin SDK (bypasses rules) to check the cascade.
    // Branches themselves no longer carry tenantSlug — only locations do.
    const branchRef = adminDb.collection('tenants').doc(tenant.tenantId).collection('branches').doc('branch-1')
    await branchRef.set({ name: 'Branch One', tenantId: tenant.tenantId })
    const locationRef = branchRef.collection('locations').doc('location-1')
    await locationRef.set({
      slug: 'location-1',
      tenantId: tenant.tenantId,
      branchId: 'branch-1',
      tenantSlug: 'old-slug',
      name: 'Location One',
    })

    const globalCoordinator = await createActor('gc-slug', 'gc-slug-1', {
      role: 'globalCoordinator',
      tenantId: tenant.tenantId,
      locationIds: [],
      isAssistant: false,
    })
    const updateSlug = httpsCallable(globalCoordinator.functions, 'tenantsUpdateSlug')
    await updateSlug({ tenantId: tenant.tenantId, slug: 'new-slug' })

    const tenantDoc = await adminDb.collection('tenants').doc(tenant.tenantId).get()
    expect(tenantDoc.data()?.slug).toBe('new-slug')

    const locationDoc = await locationRef.get()
    expect(locationDoc.data()?.tenantSlug).toBe('new-slug')
  })

  test('tenantsUpdateSlug rejects a slug already used by another tenant', async () => {
    const superAdmin = await createActor('super-admin-slug-dup', 'super-slug-dup', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    await createTenant({ slug: 'taken-slug', name: 'Taken' })
    const { data: tenantB } = await createTenant({ slug: 'tenant-b-slug', name: 'Tenant B' })

    const globalCoordinator = await createActor('gc-slug-dup', 'gc-slug-dup-1', {
      role: 'globalCoordinator',
      tenantId: tenantB.tenantId,
      locationIds: [],
      isAssistant: false,
    })
    const updateSlug = httpsCallable(globalCoordinator.functions, 'tenantsUpdateSlug')
    await expectCallableErrorCode(updateSlug({ tenantId: tenantB.tenantId, slug: 'taken-slug' }), 'already-exists')
  })

  test('a Global Coordinator cannot rename a different tenant\'s slug', async () => {
    const superAdmin = await createActor('super-admin-slug-other', 'super-slug-other', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    const { data: tenantA } = await createTenant({ slug: 'tenant-a-slug', name: 'Tenant A' })

    const globalCoordinator = await createActor('gc-slug-other', 'gc-slug-other-1', {
      role: 'globalCoordinator',
      tenantId: 'some-other-tenant-id',
      locationIds: [],
      isAssistant: false,
    })
    const updateSlug = httpsCallable(globalCoordinator.functions, 'tenantsUpdateSlug')
    await expectCallableErrorCode(updateSlug({ tenantId: tenantA.tenantId, slug: 'hijacked' }), 'permission-denied')
  })

  test('a non-Super-Admin cannot create a tenant', async () => {
    const globalCoordinator = await createActor('global-coordinator-1', 'gc-1', {
      role: 'globalCoordinator',
      tenantId: 'some-tenant',
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable(globalCoordinator.functions, 'tenantsCreate')
    await expectCallableErrorCode(createTenant({ slug: 'should-fail', name: 'Should Fail' }), 'permission-denied')
  })

  test('an unauthenticated caller is rejected outright', async () => {
    const app = initializeApp({ apiKey: 'fake-api-key', projectId: PROJECT_ID }, 'anon-caller')
    clientApps.push(app)
    const functions = getFunctions(app)
    connectFunctionsEmulator(functions, EMULATOR_HOST, 5001)

    const createTenant = httpsCallable(functions, 'tenantsCreate')
    await expectCallableErrorCode(createTenant({ slug: 'nope', name: 'Nope' }), 'unauthenticated')
  })
})

describe('invites-* and roles-* callables', () => {
  test('a Super Admin can invite a Global Coordinator, who claims it and gets custom claims + a mirrored users/{uid} doc', async () => {
    const superAdmin = await createActor('super-admin-invite', 'super-invite', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    const { data: tenant } = await createTenant({ slug: 'invite-church', name: 'Invite Church' })

    const createInvite = httpsCallable(superAdmin.functions, 'invitesCreate')
    await createInvite({
      email: 'new-coordinator@example.com',
      role: 'globalCoordinator',
      tenantId: tenant.tenantId,
      locationIds: [],
      isAssistant: false,
    })

    // The invited person signs in for the first time with no claims yet...
    const newCoordinator = await createActor('new-coordinator', 'new-coord-1', null)
    await adminAuth.updateUser('new-coord-1', { email: 'new-coordinator@example.com' })
    // ...needs a fresh sign-in so the ID token reflects the just-set email.
    const refreshedToken = await adminAuth.createCustomToken('new-coord-1')
    await signInWithCustomToken(newCoordinator.auth, refreshedToken)

    const claimInvite = httpsCallable<unknown, { claimed: boolean; role?: string }>(
      newCoordinator.functions,
      'invitesClaim',
    )
    const claimResult = await claimInvite({})
    expect(claimResult.data.claimed).toBe(true)
    expect(claimResult.data.role).toBe('globalCoordinator')

    const userRecord = await adminAuth.getUser('new-coord-1')
    expect(userRecord.customClaims?.role).toBe('globalCoordinator')
    expect(userRecord.customClaims?.tenantId).toBe(tenant.tenantId)

    const mirrorDoc = await getDoc(doc(superAdmin.firestore, 'users', 'new-coord-1'))
    expect(mirrorDoc.data()?.role).toBe('globalCoordinator')
    expect(mirrorDoc.data()?.status).toBe('active')
  })

  test('a Global Coordinator can only grant the Location Coordinator role within their own tenant', async () => {
    const superAdmin = await createActor('super-admin-roles', 'super-roles', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const createTenant = httpsCallable<{ slug: string; name: string }, { tenantId: string }>(
      superAdmin.functions,
      'tenantsCreate',
    )
    const { data: tenantA } = await createTenant({ slug: 'tenant-a', name: 'Tenant A' })
    const { data: tenantB } = await createTenant({ slug: 'tenant-b', name: 'Tenant B' })

    const globalCoordinatorA = await createActor('gc-a', 'gc-a-1', {
      role: 'globalCoordinator',
      tenantId: tenantA.tenantId,
      locationIds: [],
      isAssistant: false,
    })

    await adminAuth.createUser({ uid: 'target-user-1', email: 'target1@example.com' })
    const assignRole = httpsCallable(globalCoordinatorA.functions, 'rolesAssign')

    // Allowed: locationCoordinator, within their own tenant.
    await expect(
      assignRole({ uid: 'target-user-1', role: 'locationCoordinator', tenantId: tenantA.tenantId, locationIds: [] }),
    ).resolves.toBeTruthy()

    // Disallowed: trying to hand out globalCoordinator (above their own tier).
    await adminAuth.createUser({ uid: 'target-user-2', email: 'target2@example.com' })
    await expectCallableErrorCode(
      assignRole({ uid: 'target-user-2', role: 'globalCoordinator', tenantId: tenantA.tenantId, locationIds: [] }),
      'permission-denied',
    )

    // Disallowed: locationCoordinator, but for a *different* tenant than their own.
    await adminAuth.createUser({ uid: 'target-user-3', email: 'target3@example.com' })
    await expectCallableErrorCode(
      assignRole({ uid: 'target-user-3', role: 'locationCoordinator', tenantId: tenantB.tenantId, locationIds: [] }),
      'permission-denied',
    )
  })

  test('rolesRevoke clears claims and marks the user doc disabled', async () => {
    const superAdmin = await createActor('super-admin-revoke', 'super-revoke', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    await adminAuth.createUser({ uid: 'revoke-target', email: 'revoke@example.com' })
    const assignRole = httpsCallable(superAdmin.functions, 'rolesAssign')
    await assignRole({ uid: 'revoke-target', role: 'locationCoordinator', tenantId: 'some-tenant', locationIds: ['b1'] })

    const revokeRole = httpsCallable(superAdmin.functions, 'rolesRevoke')
    await revokeRole({ uid: 'revoke-target' })

    const userRecord = await adminAuth.getUser('revoke-target')
    expect(userRecord.customClaims ?? {}).toEqual({})

    const mirrorDoc = await getDoc(doc(superAdmin.firestore, 'users', 'revoke-target'))
    expect(mirrorDoc.data()?.status).toBe('disabled')
  })

  test('rolesAssign reports a clean not-found error for a uid that does not exist', async () => {
    const superAdmin = await createActor('super-admin-missing-uid', 'super-missing-uid', {
      role: 'superAdmin',
      tenantId: null,
      locationIds: [],
      isAssistant: false,
    })
    const assignRole = httpsCallable(superAdmin.functions, 'rolesAssign')
    await expectCallableErrorCode(
      assignRole({ uid: 'this-uid-does-not-exist', role: 'locationCoordinator', tenantId: 'some-tenant', locationIds: [] }),
      'not-found',
    )
  })
})
