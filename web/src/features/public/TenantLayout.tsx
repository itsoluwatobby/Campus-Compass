import { useEffect, useState } from 'react'
import { Navigate, Outlet, useParams } from 'react-router'
import { LanguageProvider } from '../../i18n/LanguageContext'
import { ThemeProvider } from '../../theming/ThemeProvider'
import { Footer } from './Footer'
import { LanguageSwitcher } from './LanguageSwitcher'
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
      <LanguageProvider tenantSlug={tenant.slug} defaultLang={tenant.themeConfig.languageId ?? 'en'}>
        <div className="flex items-center justify-end gap-2 px-6 pt-4">
          <LanguageSwitcher />
          <ModeToggle />
        </div>
        <Outlet context={tenant} />
        <Footer tenant={tenant} />
      </LanguageProvider>
    </ThemeProvider>
  )
}
