// One-off, local-only script to mint the first Super Admin.
// Not deployed as part of the app — claims can only be set with Admin SDK credentials,
// and the app's own callable functions require an existing Super Admin to grant that role,
// so the very first one has to be bootstrapped out-of-band.
//
// Usage:
//   1. Have the target user sign in to the deployed/emulated app at least once (Google or magic
//      link) so their Firebase Auth account exists.
//   2. GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json SUPER_ADMIN_EMAIL=you@example.com npm run bootstrap
import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { readFileSync } from 'node:fs'

const email = process.env.SUPER_ADMIN_EMAIL
if (!email) {
  console.error('Set SUPER_ADMIN_EMAIL to the email of a user who has already signed in once.')
  process.exit(1)
}

const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './serviceAccountKey.json'
const serviceAccount = JSON.parse(readFileSync(credentialPath, 'utf8'))
initializeApp({ credential: cert(serviceAccount) })

const auth = getAuth()
const db = getFirestore()

const user = await auth.getUserByEmail(email)

await auth.setCustomUserClaims(user.uid, {
  role: 'superAdmin',
  tenantId: null,
  locationIds: [],
  isAssistant: false,
})

await db.collection('users').doc(user.uid).set(
  {
    email,
    role: 'superAdmin',
    tenantId: null,
    locationIds: [],
    isAssistant: false,
    status: 'active',
    invitedBy: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  },
  { merge: true },
)

console.log(`${email} (uid: ${user.uid}) is now a Super Admin. They must sign out/in again to pick up the new claims.`)
