import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext'

export function DashboardHome() {
  const { claims } = useAuth()

  if (claims.role === 'superAdmin') {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">Platform admin</h1>
        <Link to="/dashboard/super-admin/tenants" className="text-blue-900 hover:underline dark:text-blue-300">
          Manage tenants →
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-xl font-semibold">
        {claims.role === 'globalCoordinator' ? 'Global Coordinator' : 'Branch Coordinator'}
      </h1>
      <Link to="/dashboard/branches" className="text-blue-900 hover:underline dark:text-blue-300">
        Manage branches →
      </Link>
    </div>
  )
}
