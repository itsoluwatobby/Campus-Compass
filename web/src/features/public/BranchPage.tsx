import { useEffect, useState } from 'react'
import { Navigate, useOutletContext, useParams } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { IconLocation, IconMail, IconMessageCircle, IconPhone } from '../../components/icons'
import { directionsLink, mailtoLink, telLink, whatsappLink } from '../../lib/contactLinks'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { recordVisit } from '../../lib/visits'
import { BlogListSection } from './BlogListSection'
import { ContactForm } from './ContactForm'
import { getBranchBlogs, getBranchBySlug, getTenantWideBlogs, type PublicBlog, type PublicBranch, type Tenant } from './queries'

export function BranchPage() {
  const tenant = useOutletContext<Tenant>()
  const { branchSlug } = useParams<{ branchSlug: string }>()
  const { ensureAnonymousSignIn } = useAuth()
  const [branch, setBranch] = useState<PublicBranch | null | undefined>(undefined)
  const [blogs, setBlogs] = useState<PublicBlog[]>([])

  useDocumentMeta({
    title: branch ? `${branch.name} | ${tenant.name}` : `${tenant.name} | Campus Compass`,
    description: branch?.address ?? `Find directions and contact info for a ${tenant.name} campus.`,
    image: branch?.imageUrl,
    structuredData: branch
      ? {
          '@type': 'LocalBusiness',
          name: branch.name,
          url: window.location.href,
          ...(branch.imageUrl ? { image: branch.imageUrl } : {}),
          ...(branch.address ? { address: branch.address } : {}),
          ...(branch.coordinator.phone ? { telephone: branch.coordinator.phone } : {}),
          ...(branch.coordinator.email ? { email: branch.coordinator.email } : {}),
          geo: { '@type': 'GeoCoordinates', latitude: branch.location.lat, longitude: branch.location.lng },
          parentOrganization: { '@type': 'Organization', name: tenant.name },
        }
      : undefined,
  })

  useEffect(() => {
    if (!branchSlug) return
    getBranchBySlug(tenant.id, branchSlug).then((found) => {
      setBranch(found)
      if (found) {
        Promise.all([getBranchBlogs(tenant.id, found.id), getTenantWideBlogs(tenant.id)]).then(([branchBlogs, tenantBlogs]) =>
          setBlogs([...branchBlogs, ...tenantBlogs].sort((a, b) => (b.publishedAt?.toMillis() ?? 0) - (a.publishedAt?.toMillis() ?? 0))),
        )
        ensureAnonymousSignIn()
          .then((user) => recordVisit(tenant.id, found.id, user.uid))
          .catch(() => {
            // Analytics is best-effort — never block the page on it.
          })
      }
    })
    // ensureAnonymousSignIn is stable for the lifetime of the AuthProvider; omitting it from deps
    // avoids re-recording a visit on unrelated auth-state churn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.id, branchSlug])

  if (branch === undefined) {
    return <main className="p-10 text-center text-slate-400">Loading…</main>
  }
  if (!branch || !branch.isPublished) {
    return <Navigate to={`/t/${tenant.slug}`} replace />
  }

  const { coordinator, location } = branch

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      {branch.imageUrl ? (
        <img src={branch.imageUrl} alt={branch.name} className="h-56 w-full rounded-3xl object-cover shadow-sm" />
      ) : (
        <div
          className="flex h-56 w-full items-center justify-center rounded-3xl text-5xl font-bold text-white shadow-sm"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          {branch.name.charAt(0)}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium" style={{ color: 'var(--color-primary)' }}>
          {tenant.name}
        </p>
        <h1 className="text-3xl font-bold sm:text-4xl">{branch.name}</h1>
        {branch.address && (
          <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <IconLocation className="h-4 w-4 shrink-0" /> {branch.address}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          href={directionsLink(location.lat, location.lng)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          <IconLocation className="h-4 w-4" /> Get directions
        </a>
        {coordinator.email && (
          <a
            href={mailtoLink(coordinator.email)}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <IconMail className="h-4 w-4" /> Email {coordinator.name || 'coordinator'}
          </a>
        )}
        {coordinator.phone && (
          <>
            <a
              href={telLink(coordinator.phone)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <IconPhone className="h-4 w-4" /> Call
            </a>
            <a
              href={whatsappLink(coordinator.phone, `Hi, I'm trying to find ${branch.name}.`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <IconMessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          </>
        )}
      </div>

      <BlogListSection tenant={tenant} blogs={blogs} />

      <ContactForm tenantId={tenant.id} branchId={branch.id} />
    </main>
  )
}
