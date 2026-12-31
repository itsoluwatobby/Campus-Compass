import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check'
import { type Auth, connectAuthEmulator, getAuth } from 'firebase/auth'
import { type FirebaseApp, getApps, initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, type Firestore, getFirestore } from 'firebase/firestore'
import { connectFunctionsEmulator, type Functions, getFunctions } from 'firebase/functions'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const app: FirebaseApp = getApps()[0] ?? initializeApp(firebaseConfig)
export const auth: Auth = getAuth(app)
export const db: Firestore = getFirestore(app)
export const functions: Functions = getFunctions(app)

if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
}

// App Check raises the bar against scripted abuse of the public write paths (blog reactions,
// contact messages) that have no other server-side rate limiting available on this stack. Inert
// until VITE_RECAPTCHA_SITE_KEY is set, so local dev never needs reCAPTCHA set up — enabling it
// is a production rollout step: create a reCAPTCHA v3 site key, enable App Check for this
// Firebase project/site in the console, then set the env var. Not yet enforced in firestore.rules
// (that would reject every request from this emulator-based dev/test setup, which cannot present
// a real App Check token) — enforcement is the last step once a real site key is live.
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined
if (recaptchaSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  })
}
