import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from './AuthContext'
import type { Role } from './claims'

interface RequireRoleProps {
  roles: Role[]
  tenantId?: string
  children: ReactNode
}

/**
 * UX convenience only — real enforcement is Firestore rules + Cloud Functions claim checks.
 * This just avoids flashing dashboard UI the user has no access to before it 403s server-side.
 */
export function RequireRole({ roles, tenantId, children }: RequireRoleProps) {
  const { user, claims, loading } = useAuth()

  if (loading) return null

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (!claims.role) {
    // Signed in but no role granted at all (invite not claimed yet, or no access) — never send
    // this case to /login: LoginPage redirects any signed-in user straight to /dashboard, which
    // is guarded by this same check, so /login <-> /dashboard would loop forever here.
    return <NoAccess />
  }

  if (!roles.includes(claims.role)) {
    // A real role, just not one allowed for this specific (possibly nested) route — send them
    // back to their own dashboard home instead of all the way out to /login.
    return <Navigate to="/dashboard" replace />
  }

  if (tenantId && claims.role !== 'superAdmin' && claims.tenantId !== tenantId) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

function NoAccess() {
  const { signOut } = useAuth()
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">No dashboard access yet</h1>
      <p className="text-sm text-slate-500">
        Your account isn't linked to a coordinator role. If you were invited, make sure you're signing in with the
        email the invite was sent to, then refresh this page.
      </p>
      <button type="button" onClick={() => signOut()} className="text-sm text-blue-900 hover:underline dark:text-blue-300">
        Sign out
      </button>
    </main>
  )
}
