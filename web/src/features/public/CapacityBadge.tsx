import type { CapacityStatus } from './queries'

const CAPACITY_LABELS: Record<CapacityStatus, { label: string; tenantClassName: string; siteClassName: string }> = {
  low: {
    label: 'Plenty of room',
    tenantClassName: 'bg-emerald-50 text-emerald-700 tenant-dark:bg-emerald-900/30 tenant-dark:text-emerald-300',
    siteClassName: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  },
  moderate: {
    label: 'Moderately busy',
    tenantClassName: 'bg-amber-50 text-amber-700 tenant-dark:bg-amber-900/30 tenant-dark:text-amber-300',
    siteClassName: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  },
  high: {
    label: 'Very busy',
    tenantClassName: 'bg-red-50 text-red-700 tenant-dark:bg-red-900/30 tenant-dark:text-red-300',
    siteClassName: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  },
}

interface CapacityBadgeProps {
  status: CapacityStatus | null | undefined
  className?: string
  /** 'tenant' (default) for anything rendered under TenantLayout/ThemeProvider, which must follow
   * the tenant's own ModeToggle via `tenant-dark:` rather than the OS-driven `dark:` variant — see
   * the comment on `tenant-dark` in index.css. 'site' for Campus Compass's own marketing pages
   * (e.g. HomePage), which aren't inside that subtree and need the regular `dark:` variant instead. */
  scheme?: 'tenant' | 'site'
}

/** Shared across every place a location's current-capacity status is shown publicly (the detail
 * page hero, the tenant page's location cards, and the homepage's "nearest to you" results) so the
 * colors/labels can't drift between them. */
export function CapacityBadge({ status, className, scheme = 'tenant' }: CapacityBadgeProps) {
  if (!status) return null
  const info = CAPACITY_LABELS[status]
  const colorClassName = scheme === 'site' ? info.siteClassName : info.tenantClassName
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colorClassName} ${className ?? ''}`}
    >
      {info.label}
    </span>
  )
}
