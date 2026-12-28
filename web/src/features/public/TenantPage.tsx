import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import {
  IconArrowRight,
  IconBuilding,
  IconGrid,
  IconMapPin,
  IconMessageCircle,
  IconSearch,
  IconUsers,
} from '../../components/icons'
import { useTranslation } from '../../i18n/LanguageContext'
import { whatsappLink } from '../../lib/contactLinks'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { BlogListSection } from './BlogListSection'
import { CapacityBadge } from './CapacityBadge'
import { ContactForm } from './ContactForm'
import { getPublishedLocations, getTenantWideBlogs, type PublicBlog, type PublicLocationGroup, type Tenant } from './queries'

export function TenantPage() {
  const tenant = useOutletContext<Tenant>()
  const { t } = useTranslation()
  const [groups, setGroups] = useState<PublicLocationGroup[]>([])
  const [blogs, setBlogs] = useState<PublicBlog[]>([])
  const [searchQuery, setSearchQuery] = useState('')

  useDocumentMeta({
    title: `${tenant.name} | Campus Compass`,
    description: `Find a ${tenant.name} campus near you and how to get in touch.`,
    image: tenant.logoUrl,
    structuredData: {
      '@type': 'Organization',
      name: tenant.name,
      url: window.location.href,
      ...(tenant.logoUrl ? { logo: tenant.logoUrl } : {}),
      ...(tenant.footerConfig?.address ? { address: tenant.footerConfig.address } : {}),
      ...(tenant.footerConfig?.contactEmail ? { email: tenant.footerConfig.contactEmail } : {}),
      ...(tenant.footerConfig?.contactPhone ? { telephone: tenant.footerConfig.contactPhone } : {}),
    },
  })

  useEffect(() => {
    getPublishedLocations(tenant.id).then(setGroups)
    getTenantWideBlogs(tenant.id).then(setBlogs)
  }, [tenant.id])

  const totalLocations = useMemo(() => groups.reduce((n, g) => n + g.locations.length, 0), [groups])

  // Only show a branch heading when there's more than one branch to disambiguate — a single-branch
  // tenant (the common case) just gets a flat location grid, same as before this feature existed.
  const showBranchHeadings = groups.length > 1

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return groups
    return groups
      .map((g) => ({
        ...g,
        locations: g.locations.filter(
          (l) => l.name.toLowerCase().includes(q) || (l.address ?? '').toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.locations.length > 0)
  }, [groups, searchQuery])

  return (
    <main className="flex flex-1 flex-col">
      {/* Hero — full-bleed gradient band derived from the tenant's own palette, echoing the
          marketing home page's hero treatment but themeable instead of brand-locked. */}
      <div
        className="relative overflow-hidden border-b border-slate-200/70 tenant-dark:border-slate-800"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 16%, transparent), color-mix(in srgb, var(--color-secondary) 12%, transparent) 60%, transparent)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-24 -z-10 flex justify-center opacity-30 blur-3xl"
        >
          <div
            className="h-64 w-lg rounded-full"
            style={{ background: 'linear-gradient(135deg, var(--color-primary), var(--color-accent, var(--color-secondary)))' }}
          />
        </div>

        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-6 py-16 text-center sm:py-20">
          {tenant.logoUrl ? (
            <img
              src={tenant.logoUrl}
              alt={`${tenant.name} logo`}
              className="h-24 w-24 rounded-full object-cover shadow-lg ring-4 ring-white tenant-dark:ring-slate-900"
            />
          ) : (
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full text-3xl font-bold text-white shadow-lg ring-4 ring-white tenant-dark:ring-slate-900"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              {tenant.name.charAt(0)}
            </div>
          )}
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{tenant.name}</h1>
          {tenant.footerConfig?.address && (
            <p className="flex items-center gap-1.5 text-slate-600 tenant-dark:text-slate-400">
              <IconMapPin className="h-4 w-4 shrink-0" /> {tenant.footerConfig.address}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            {totalLocations > 0 && (
              <a
                href="#campuses"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-transform hover:-translate-y-0.5"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <IconBuilding className="h-4 w-4" /> {t('campuses')} <IconArrowRight className="h-3.5 w-3.5" />
              </a>
            )}
            {tenant.footerConfig?.contactPhone && (
              <a
                href={whatsappLink(tenant.footerConfig.contactPhone, `Hi, I'd like to know more about ${tenant.name}.`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-transform hover:-translate-y-0.5"
              >
                <IconMessageCircle className="h-4 w-4" /> {t('chatOnWhatsapp')}
              </a>
            )}
          </div>

          {totalLocations > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500 tenant-dark:text-slate-400">
              <IconUsers className="h-3.5 w-3.5" />
              {totalLocations} {totalLocations === 1 ? 'campus' : 'campuses'}
              {groups.length > 1 ? ` across ${groups.length} branches` : ''}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-16 px-6 py-16">
        <section id="campuses" className="flex scroll-mt-6 flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <IconBuilding className="h-4.5 w-4.5" />
              </div>
              <h2 className="text-xl font-bold">{t('campuses')}</h2>
            </div>
            {totalLocations > 1 && (
              <label className="relative w-full sm:w-64">
                <span className="sr-only">{t('campuses')}</span>
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or address…"
                  className="w-full rounded-full border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm text-slate-900 focus:border-slate-400 focus:outline-none tenant-dark:border-slate-700 tenant-dark:bg-slate-800 tenant-dark:text-white"
                />
              </label>
            )}
          </div>
          {filteredGroups.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-400 tenant-dark:border-slate-700">
              {totalLocations === 0 ? t('noCampusesYet') : 'No campuses match your search.'}
            </p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.branchId} className="flex flex-col gap-3">
                {showBranchHeadings && (
                  <h3 className="flex items-center gap-1.5 border-b border-slate-100 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-500 tenant-dark:border-slate-800 tenant-dark:text-slate-400">
                    <IconBuilding className="h-4 w-4 shrink-0" /> {group.branchName}
                  </h3>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {group.locations.map((location) => (
                    <Link
                      key={location.id}
                      to={`/t/${tenant.slug}/${location.slug}`}
                      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/3 transition-all hover:-translate-y-1 hover:shadow-xl tenant-dark:border-slate-800 tenant-dark:bg-slate-900"
                    >
                      <div className="relative h-32 w-full shrink-0 overflow-hidden">
                        {location.imageUrl ? (
                          <img
                            src={location.imageUrl}
                            alt=""
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center text-white"
                            style={{
                              background:
                                'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-secondary) 70%, var(--color-primary)))',
                            }}
                          >
                            <IconGrid className="h-8 w-8 opacity-90" />
                          </div>
                        )}
                        <div className="absolute right-2 top-2">
                          <CapacityBadge status={location.capacityStatus} className="shadow-sm" />
                        </div>
                      </div>
                      <div className="flex flex-1 items-start gap-3 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{location.name}</p>
                          {location.address && (
                            <p className="mt-0.5 truncate text-sm text-slate-500 tenant-dark:text-slate-400">{location.address}</p>
                          )}
                        </div>
                        <span
                          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-all group-hover:translate-x-0.5"
                          style={{ color: 'var(--color-primary)' }}
                        >
                          <IconArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>

        <BlogListSection tenant={tenant} blogs={blogs} />

        <ContactForm tenantId={tenant.id} locationId={null} />
      </div>
    </main>
  )
}
