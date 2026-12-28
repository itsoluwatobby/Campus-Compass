import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { Card } from '../../components/ui/Card'
import { IconArrowRight, IconBarChart, IconFileText, IconGrid, IconInbox, IconSettings, IconShield } from '../../components/icons'

const ROLE_LABELS: Record<string, string> = {
  superAdmin: 'Super Admin',
  globalCoordinator: 'Global Coordinator',
  locationCoordinator: 'Location Coordinator',
}

function QuickLinkCard({
  to,
  icon: Icon,
  title,
  description,
}: {
  to: string
  icon: typeof IconGrid
  title: string
  description: string
}) {
  return (
    <Link to={to}>
      <Card hover className="flex h-full flex-col gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{title}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p>
        </div>
        <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand-600 dark:text-brand-400">
          Open <IconArrowRight className="h-3.5 w-3.5" />
        </span>
      </Card>
    </Link>
  )
}

export function DashboardHome() {
  const { claims, user } = useAuth()

  const greetingName = user?.displayName?.split(' ')[0] ?? 'there'

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-sm font-medium text-brand-600 dark:text-brand-400">
          {claims.role ? ROLE_LABELS[claims.role] : ''}
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Welcome back, {greetingName} 👋</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {claims.role === 'superAdmin' && (
          <QuickLinkCard
            to="/dashboard/super-admin/tenants"
            icon={IconGrid}
            title="Tenants"
            description="View every tenant, block access, or change public visibility."
          />
        )}

        {(claims.role === 'globalCoordinator' || claims.role === 'locationCoordinator') && (
          <>
            <QuickLinkCard
              to="/dashboard/locations"
              icon={IconGrid}
              title="Locations"
              description="Add campuses, set their location, and manage contacts."
            />
            <QuickLinkCard
              to="/dashboard/blogs"
              icon={IconFileText}
              title="Blogs"
              description="Publish announcements, sermons, and newsletters."
            />
            <QuickLinkCard
              to="/dashboard/contacts"
              icon={IconInbox}
              title="Contacts"
              description="Coordinator directory and visitor message inbox."
            />
          </>
        )}

        {claims.role === 'globalCoordinator' && (
          <>
            <QuickLinkCard
              to="/dashboard/roles"
              icon={IconShield}
              title="Location coordinators"
              description="Invite, assign locations to, or revoke coordinators."
            />
            <QuickLinkCard
              to="/dashboard/analytics"
              icon={IconBarChart}
              title="Analytics"
              description="Compare visits and direction-clicks across your locations."
            />
            <QuickLinkCard
              to="/dashboard/app-config"
              icon={IconSettings}
              title="App configuration"
              description="Theme, font, footer, and your public tenant slug."
            />
          </>
        )}
      </div>
    </div>
  )
}
