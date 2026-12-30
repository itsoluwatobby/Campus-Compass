import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useParams } from 'react-router'
import { Logo } from '../../components/Logo'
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
    let cancelled = false
    setTenant(undefined)
    getTenantBySlug(tenantSlug).then((result) => {
      // Guards against fast navigation between two tenant slugs: without this, an earlier fetch
      // that resolves after a later one would overwrite the correct tenant with a stale one (or
      // vice versa), and every child (ContactForm, Reviews) would write under the wrong tenantId.
      if (!cancelled) setTenant(result)
    })
    return () => {
      cancelled = true
    }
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
        <div className="flex items-center justify-between gap-2 px-6 pt-4">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 tenant-dark:text-slate-400 tenant-dark:hover:text-white"
          >
            <Logo size={22} />
            Campus Compass
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ModeToggle />
          </div>
        </div>
        <Outlet context={tenant} />
        <Footer tenant={tenant} />
      </LanguageProvider>
    </ThemeProvider>
  )
}
