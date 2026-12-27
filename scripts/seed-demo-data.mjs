// One-off, local-only script to seed a demo tenant + branches for dev/testing.
// Usage: GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json npm run seed
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue, GeoPoint } from 'firebase-admin/firestore'
import { geohashForLocation } from 'geofire-common'
import { readFileSync } from 'node:fs'

const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './serviceAccountKey.json'
const serviceAccount = JSON.parse(readFileSync(credentialPath, 'utf8'))
initializeApp({ credential: cert(serviceAccount) })

const db = getFirestore()

const tenantRef = db.collection('tenants').doc()
await tenantRef.set({
  slug: 'demo',
  name: 'Demo Church',
  logoUrl: null,
  status: 'active',
  visibility: 'public',
  themeConfig: { paletteId: 'default', fontId: 'default', defaultMode: 'system' },
  footerConfig: {
    orgName: 'Demo Church',
    address: '123 Main St',
    contactEmail: 'hello@demochurch.example',
    contactPhone: '+1-555-0100',
    socials: {},
  },
  createdBy: 'seed-script',
  createdAt: FieldValue.serverTimestamp(),
  updatedAt: FieldValue.serverTimestamp(),
})

const branches = [
  { slug: 'downtown', name: 'Downtown Campus', lat: 40.7128, lng: -74.006 },
  { slug: 'uptown', name: 'Uptown Campus', lat: 40.8075, lng: -73.9626 },
  { slug: 'brooklyn', name: 'Brooklyn Campus', lat: 40.6782, lng: -73.9442 },
]

for (const branch of branches) {
  const geohash = geohashForLocation([branch.lat, branch.lng])
  await tenantRef.collection('branches').doc().set({
    slug: branch.slug,
    tenantId: tenantRef.id,
    name: branch.name,
    imageUrl: null,
    location: { lat: branch.lat, lng: branch.lng },
    geopoint: new GeoPoint(branch.lat, branch.lng),
    geohash,
    address: null,
    coordinator: { name: 'Jane Coordinator', phone: '+1-555-0101', email: 'jane@demochurch.example', uid: null },
    isPublished: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })
}

console.log(`Seeded tenant "demo" (${tenantRef.id}) with ${branches.length} branches.`)
