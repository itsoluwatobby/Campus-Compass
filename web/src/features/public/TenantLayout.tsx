import { useEffect, useState } from 'react'
import { Navigate, Outlet, useParams } from 'react-router'
import { ThemeProvider } from '../../theming/ThemeProvider'
import { Footer } from './Footer'
import { getTenantBySlug, type Tenant } from './queries'
import { ModeToggle } from './ModeToggle'

export function TenantLayout() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>()
  const [tenant, setTenant] = useState<Tenant | null | undefined>(undefined)

  useEffect(() => {
    if (!tenantSlug) return
    setTenant(undefined)
    getTenantBySlug(tenantSlug).then(setTenant)
  }, [tenantSlug])

  if (tenant === undefined) {
    return <main className="p-10 text-center text-slate-400">Loading…</main>
  }
  if (tenant === null || tenant.visibility !== 'public' || tenant.status !== 'active') {
    return <Navigate to="/" replace />
  }

  return (
    <ThemeProvider tenantSlug={tenant.slug} themeConfig={tenant.themeConfig}>
      <div className="flex justify-end px-6 pt-4">
        <ModeToggle />
      </div>
      <Outlet context={tenant} />
      <Footer tenant={tenant} />
    </ThemeProvider>
  )
}
