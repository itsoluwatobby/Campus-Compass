import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Logo'
import { IconLogOut, IconMenu, IconX } from '../../components/icons'
import { NAV_ITEMS } from './navItems'
import { useUnreadContactCount } from './useUnreadContactCount'

const ROLE_LABELS: Record<string, string> = {
  superAdmin: 'Super Admin',
  globalCoordinator: 'Global Coordinator',
  locationCoordinator: 'Location Coordinator',
}

function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { claims } = useAuth()
  const items = NAV_ITEMS.filter((item) => claims.role && item.roles.includes(claims.role))
  const unreadContacts = useUnreadContactCount(claims.tenantId, claims.role === 'globalCoordinator', claims.locationIds)

  return (
    <nav className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`
          }
        >
          <Icon className="h-4.5 w-4.5 shrink-0" />
          {label}
          {to === '/dashboard/contacts' && unreadContacts > 0 && (
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white">
              {unreadContacts > 99 ? '99+' : unreadContacts}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function DashboardLayout() {
  const { claims, signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-svh bg-slate-50 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <a href="/" className="px-2">
          <Logo size={28} withWordmark />
        </a>
        <div className="mt-8 flex-1">
          <SidebarLinks />
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-2 pt-4 dark:border-slate-800">
          <span className="truncate text-xs font-medium text-slate-500">
            {claims.role ? ROLE_LABELS[claims.role] : ''}
          </span>
          <button
            type="button"
            onClick={() => signOut()}
            aria-label="Sign out"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <IconLogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-900">
          <a href="/">
            <Logo size={26} withWordmark />
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <IconMenu className="h-5 w-5" />
          </button>
        </header>

        {mobileOpen && (
          <div className="fixed inset-0 z-20 lg:hidden">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white px-4 py-6 dark:bg-slate-900">
              <div className="mb-8 flex items-center justify-between px-2">
                <Logo size={26} withWordmark />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <IconX className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1">
                <SidebarLinks onNavigate={() => setMobileOpen(false)} />
              </div>
              <button
                type="button"
                onClick={() => signOut()}
                className="mt-4 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <IconLogOut className="h-4.5 w-4.5" /> Sign out
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8">
          <div className="mx-auto max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
