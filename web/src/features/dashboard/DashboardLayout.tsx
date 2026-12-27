import { Link, Outlet } from 'react-router'
import { useAuth } from '../../auth/AuthContext'

export function DashboardLayout() {
  const { claims, signOut } = useAuth()

  return (
    <div className="min-h-svh">
      <header className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
        <Link to="/dashboard" className="font-semibold">
          Campus Compass
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-slate-500">{claims.role}</span>
          <button type="button" onClick={() => signOut()} className="text-blue-900 hover:underline dark:text-blue-300">
            Sign out
          </button>
        </div>
      </header>
      <div className="p-6">
        <Outlet />
      </div>
    </div>
  )
}
