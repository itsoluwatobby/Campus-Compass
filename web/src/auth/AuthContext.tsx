import {
  type User,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInAnonymously,
  signInWithEmailLink,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { auth } from '../firebase/client'
import { type Claims, EMPTY_CLAIMS, parseClaims } from './claims'

const MAGIC_LINK_EMAIL_KEY = 'campus-compass:magic-link-email'

interface AuthContextValue {
  user: User | null
  claims: Claims
  loading: boolean
  signInWithGoogle: () => Promise<void>
  sendMagicLink: (email: string) => Promise<void>
  completeMagicLinkSignIn: (emailFromPrompt?: string) => Promise<boolean>
  signOut: () => Promise<void>
  refreshClaims: () => Promise<Claims>
  ensureAnonymousSignIn: () => Promise<User>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [claims, setClaims] = useState<Claims>(EMPTY_CLAIMS)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser)
      if (nextUser) {
        // Force-refresh so a just-granted role is picked up without a manual relogin.
        const result = await nextUser.getIdTokenResult(true)
        setClaims(parseClaims(result.claims))
      } else {
        setClaims(EMPTY_CLAIMS)
      }
      setLoading(false)
    })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      claims,
      loading,

      async signInWithGoogle() {
        await signInWithPopup(auth, new GoogleAuthProvider())
      },

      async sendMagicLink(email: string) {
        await sendSignInLinkToEmail(auth, email, {
          url: `${window.location.origin}/auth/action`,
          handleCodeInApp: true,
        })
        window.localStorage.setItem(MAGIC_LINK_EMAIL_KEY, email)
      },

      async completeMagicLinkSignIn(emailFromPrompt?: string) {
        if (!isSignInWithEmailLink(auth, window.location.href)) return false
        const email = emailFromPrompt ?? window.localStorage.getItem(MAGIC_LINK_EMAIL_KEY)
        if (!email) {
          throw new Error('Enter the email you used to request the sign-in link.')
        }
        await signInWithEmailLink(auth, email, window.location.href)
        window.localStorage.removeItem(MAGIC_LINK_EMAIL_KEY)
        return true
      },

      async signOut() {
        await firebaseSignOut(auth)
      },

      async refreshClaims() {
        if (!auth.currentUser) return EMPTY_CLAIMS
        const result = await auth.currentUser.getIdTokenResult(true)
        const next = parseClaims(result.claims)
        setClaims(next)
        return next
      },

      async ensureAnonymousSignIn() {
        if (auth.currentUser) return auth.currentUser
        const credential = await signInAnonymously(auth)
        return credential.user
      },
    }),
    [user, claims, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
