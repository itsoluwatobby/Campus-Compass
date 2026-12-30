import type { ComponentType, SVGProps } from 'react'
import type { Role } from '../../auth/claims'
import {
  IconBarChart,
  IconFileText,
  IconGrid,
  IconInbox,
  IconSettings,
  IconShield,
} from '../../components/icons'

export interface NavItem {
  to: string
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  roles: Role[]
  end?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: IconGrid, roles: ['superAdmin', 'globalCoordinator', 'locationCoordinator'], end: true },
  { to: '/dashboard/super-admin/tenants', label: 'Tenants', icon: IconGrid, roles: ['superAdmin'] },
  { to: '/dashboard/super-admin/onboarding-requests', label: 'Onboarding requests', icon: IconInbox, roles: ['superAdmin'] },
  { to: '/dashboard/super-admin/audit-log', label: 'Audit log', icon: IconFileText, roles: ['superAdmin'] },
  { to: '/dashboard/locations', label: 'Locations', icon: IconGrid, roles: ['globalCoordinator', 'locationCoordinator'] },
  { to: '/dashboard/blogs', label: 'Blogs', icon: IconFileText, roles: ['globalCoordinator', 'locationCoordinator'] },
  { to: '/dashboard/contacts', label: 'Contacts', icon: IconInbox, roles: ['globalCoordinator', 'locationCoordinator'] },
  { to: '/dashboard/roles', label: 'Location coordinators', icon: IconShield, roles: ['globalCoordinator'] },
  { to: '/dashboard/analytics', label: 'Analytics', icon: IconBarChart, roles: ['globalCoordinator'] },
  { to: '/dashboard/app-config', label: 'App configuration', icon: IconSettings, roles: ['globalCoordinator'] },
]
