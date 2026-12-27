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
  if (!user || !claims.role || !roles.includes(claims.role)) {
    return <Navigate to="/login" replace />
  }
  if (tenantId && claims.role !== 'superAdmin' && claims.tenantId !== tenantId) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
