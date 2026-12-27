import type { ComponentType, SVGProps } from 'react'
import type { Role } from '../../auth/claims'
import {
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
  { to: '/dashboard', label: 'Overview', icon: IconGrid, roles: ['superAdmin', 'globalCoordinator', 'branchCoordinator'], end: true },
  { to: '/dashboard/super-admin/tenants', label: 'Tenants', icon: IconGrid, roles: ['superAdmin'] },
  { to: '/dashboard/branches', label: 'Branches', icon: IconGrid, roles: ['globalCoordinator', 'branchCoordinator'] },
  { to: '/dashboard/blogs', label: 'Blogs', icon: IconFileText, roles: ['globalCoordinator', 'branchCoordinator'] },
  { to: '/dashboard/contacts', label: 'Contacts', icon: IconInbox, roles: ['globalCoordinator', 'branchCoordinator'] },
  { to: '/dashboard/roles', label: 'Branch coordinators', icon: IconShield, roles: ['globalCoordinator'] },
  { to: '/dashboard/app-config', label: 'App configuration', icon: IconSettings, roles: ['globalCoordinator'] },
]
