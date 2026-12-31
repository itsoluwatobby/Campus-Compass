import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useOutletContext, useParams } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { IconArrowRight, IconLocation, IconMail, IconMessageCircle, IconPhone } from '../../components/icons'
import { useTranslation } from '../../i18n/LanguageContext'
import { directionsLink, mailtoLink, telLink, whatsappLink } from '../../lib/contactLinks'
import { DAY_LABELS_SHORT, formatTime, getOpenStatus } from '../../lib/hours'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { recordDirectionClick, recordVisit } from '../../lib/visits'
import { LocationMapPreview } from '../../maps/LocationMapPreview'
import { BlogListSection } from './BlogListSection'
import { CapacityBadge } from './CapacityBadge'
import { ContactForm } from './ContactForm'
import { Gallery } from './Gallery'
import {
  getLocationBlogs,
  getLocationBySlug,
  getLocationServices,
  getTenantWideBlogs,
  type LocationService,
  type PublicBlog,
  type PublicLocation,
  type Tenant,
} from './queries'
import { Reviews } from './Reviews'
import { ServiceSchedule } from './ServiceSchedule'

export function LocationPage() {
  const tenant = useOutletContext<Tenant>()
  const { locationSlug } = useParams<{ locationSlug: string }>()
  const { ensureAnonymousSignIn } = useAuth()
  const { t } = useTranslation()
  const [location, setLocation] = useState<PublicLocation | null | undefined>(undefined)
  const [blogs, setBlogs] = useState<PublicBlog[]>([])
  const [services, setServices] = useState<LocationService[]>([])

  const firstContact = location?.contacts[0]

  useDocumentMeta({
    title: location ? `${location.name} | ${tenant.name}` : `${tenant.name} | Campus Compass`,
    description: location?.address ?? `Find directions and contact info for a ${tenant.name} campus.`,
    image: location?.imageUrl,
    structuredData: location
      ? {
          '@type': 'LocalBusiness',
          name: location.name,
          url: window.location.href,
          ...(location.imageUrl ? { image: location.imageUrl } : {}),
          ...(location.address ? { address: location.address } : {}),
          ...(firstContact?.phone ? { telephone: firstContact.phone } : {}),
          ...(firstContact?.email ? { email: firstContact.email } : {}),
          geo: { '@type': 'GeoCoordinates', latitude: location.location.lat, longitude: location.location.lng },
          parentOrganization: { '@type': 'Organization', name: tenant.name },
        }
      : undefined,
  })

  useEffect(() => {
    if (!locationSlug) return
    // Guards against fast navigation between two location cards: without `cancelled`, an earlier
    // fetch resolving after a later one would render the wrong location's hero/contacts/gallery
    // under the slug now in the URL, and could still log a visit/direction-click against a
    // location that's no longer displayed.
    let cancelled = false
    getLocationBySlug(tenant.id, locationSlug).then((found) => {
      if (cancelled) return
      setLocation(found)
      if (found) {
        Promise.all([getLocationBlogs(tenant.id, found.id), getTenantWideBlogs(tenant.id)]).then(([locationBlogs, tenantBlogs]) => {
          if (!cancelled) {
            setBlogs([...locationBlogs, ...tenantBlogs].sort((a, b) => (b.publishedAt?.toMillis() ?? 0) - (a.publishedAt?.toMillis() ?? 0)))
          }
        })
        getLocationServices(tenant.id, found.branchId, found.id).then((result) => {
          if (!cancelled) setServices(result)
        })
        ensureAnonymousSignIn()
          .then((user) => {
            if (!cancelled) recordVisit(tenant.id, found.branchId, found.id, user.uid)
          })
          .catch(() => {
            // Analytics is best-effort — never block the page on it.
          })
      }
    })
    return () => {
      cancelled = true
    }
    // ensureAnonymousSignIn is stable for the lifetime of the AuthProvider; omitting it from deps
    // avoids re-recording a visit on unrelated auth-state churn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.id, locationSlug])

  const openStatus = useMemo(() => getOpenStatus(location?.hours ?? null), [location?.hours])

  function handleDirectionsClick() {
    if (!location) return
    ensureAnonymousSignIn()
      .then((user) => recordDirectionClick(tenant.id, location.branchId, location.id, user.uid))
      .catch(() => {
        // Analytics is best-effort — never block navigation on it.
      })
  }

  if (location === undefined) {
    return <main className="p-10 text-center text-slate-400">Loading…</main>
  }
  if (!location || !location.isPublished) {
    return <Navigate to={`/t/${tenant.slug}`} replace />
  }

  const { contacts, location: geo } = location

  return (
    <main className="flex-1">
      {/* Hero */}
      <div className="relative h-72 w-full overflow-hidden sm:h-96">
        {location.imageUrl ? (
          <img src={location.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full" style={{ backgroundColor: 'var(--color-primary)' }} />
        )}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0.15) 55%, rgba(0,0,0,0.05))' }}
        />
        <div className="absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-6 text-white sm:py-8">
          <Link
            to={`/t/${tenant.slug}`}
            className="inline-flex w-fit items-center gap-1 text-sm font-medium text-white/80 hover:text-white"
          >
            {tenant.name}
          </Link>
          <h1 className="text-3xl font-bold drop-shadow-sm sm:text-5xl">{location.name}</h1>
          <div className="flex flex-wrap items-center gap-3">
            {location.address && (
              <p className="flex items-center gap-1.5 text-white/90">
                <IconLocation className="h-4 w-4 shrink-0" /> {location.address}
              </p>
            )}
            <CapacityBadge status={location.capacityStatus} />
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-10 lg:flex-row lg:items-start lg:gap-8 lg:py-14">
        {/* Main column */}
        <div className="flex flex-1 flex-col gap-10">
          <a
            href={directionsLink(geo.lat, geo.lng)}
            target="_blank"
            rel="noreferrer"
            onClick={handleDirectionsClick}
            className="inline-flex w-fit items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md transition-transform hover:-translate-y-0.5"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            <IconLocation className="h-4 w-4" /> {t('getDirections')} <IconArrowRight className="h-4 w-4" />
          </a>

          <Gallery urls={location.galleryUrls} alt={location.name} />

          <ServiceSchedule services={services} />

          <BlogListSection tenant={tenant} blogs={blogs} />

          <Reviews
            tenantId={tenant.id}
            branchId={location.branchId}
            locationId={location.id}
            locationName={location.name}
            tenantVisibility={tenant.visibility}
            tenantStatus={tenant.status}
          />

          <ContactForm tenantId={tenant.id} locationId={location.id} />
        </div>

        {/* Sidebar */}
        <aside className="flex w-full flex-col gap-4 lg:sticky lg:top-6 lg:w-80 lg:shrink-0">
          {contacts.length === 0 ? null : (
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 p-5 tenant-dark:border-slate-800">
              {contacts.map((contact, i) => (
                <div key={i} className={i > 0 ? 'border-t border-slate-100 pt-4 tenant-dark:border-slate-800' : undefined}>
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
                      style={{ backgroundColor: 'var(--color-primary)' }}
                    >
                      {(contact.name || tenant.name).charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">{t('contactLabel')}</p>
                      <p className="truncate font-semibold">{contact.name || t('contactFallback')}</p>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col gap-2">
                    {contact.email && (
                      <a
                        href={mailtoLink(contact.email)}
                        className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium hover:bg-slate-50 tenant-dark:border-slate-800 tenant-dark:hover:bg-slate-800"
                      >
                        <IconMail className="h-4 w-4 shrink-0" style={{ color: 'var(--color-primary)' }} />
                        <span className="truncate">{t('email')}</span>
                      </a>
                    )}
                    {contact.phone && (
                      <>
                        <a
                          href={telLink(contact.phone)}
                          className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium hover:bg-slate-50 tenant-dark:border-slate-800 tenant-dark:hover:bg-slate-800"
                        >
                          <IconPhone className="h-4 w-4 shrink-0" style={{ color: 'var(--color-primary)' }} />
                          {t('call')}
                        </a>
                        <a
                          href={whatsappLink(contact.phone, `Hi, I'm trying to find ${location.name}.`)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium hover:bg-slate-50 tenant-dark:border-slate-800 tenant-dark:hover:bg-slate-800"
                        >
                          <IconMessageCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--color-primary)' }} />
                          {t('whatsapp')}
                        </a>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {openStatus && location.hours && (
            <details className="group flex flex-col gap-2 rounded-2xl border border-slate-200/80 p-5 tenant-dark:border-slate-800">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                    openStatus.isOpen ? 'text-emerald-600 tenant-dark:text-emerald-400' : 'text-slate-500 tenant-dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${openStatus.isOpen ? 'bg-emerald-500' : 'bg-slate-400'}`}
                    aria-hidden="true"
                  />
                  {openStatus.label}
                </span>
                <span className="text-xs text-slate-400 group-open:hidden">{t('showHours')}</span>
              </summary>
              <ul className="mt-2 flex flex-col gap-1 text-sm text-slate-600 tenant-dark:text-slate-300">
                {location.hours.map((d, i) => (
                  <li key={i} className="flex items-center justify-between">
                    <span>{DAY_LABELS_SHORT[i]}</span>
                    <span>{d.closed ? t('closed') : `${formatTime(d.open)} – ${formatTime(d.close)}`}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <LocationMapPreview
            location={geo}
            name={location.name}
            className="h-48 w-full overflow-hidden rounded-2xl border border-slate-200/80 tenant-dark:border-slate-800"
          />
        </aside>
      </div>
    </main>
  )
}
