import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { IconArrowRight, IconGrid, IconMapPin } from '../../components/icons'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { BlogListSection } from './BlogListSection'
import { ContactForm } from './ContactForm'
import { getPublishedBranches, getTenantWideBlogs, type PublicBlog, type PublicBranch, type Tenant } from './queries'

export function TenantPage() {
  const tenant = useOutletContext<Tenant>()
  const [branches, setBranches] = useState<PublicBranch[]>([])
  const [blogs, setBlogs] = useState<PublicBlog[]>([])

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
    getPublishedBranches(tenant.id).then(setBranches)
    getTenantWideBlogs(tenant.id).then(setBlogs)
  }, [tenant.id])

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-6 py-16">
      <div
        className="flex flex-col items-center gap-4 rounded-3xl border border-slate-200/70 px-6 py-12 text-center dark:border-slate-800"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 12%, transparent), color-mix(in srgb, var(--color-secondary) 10%, transparent))',
        }}
      >
        {tenant.logoUrl ? (
          <img
            src={tenant.logoUrl}
            alt={`${tenant.name} logo`}
            className="h-20 w-20 rounded-full object-cover shadow-sm"
          />
        ) : (
          <div
            className="flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold text-white shadow-sm"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            {tenant.name.charAt(0)}
          </div>
        )}
        <h1 className="text-3xl font-bold sm:text-4xl">{tenant.name}</h1>
        {tenant.footerConfig?.address && (
          <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <IconMapPin className="h-4 w-4 shrink-0" /> {tenant.footerConfig.address}
          </p>
        )}
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Campuses</h2>
        {branches.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-400 dark:border-slate-700">
            No campuses listed yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {branches.map((branch) => (
              <Link
                key={branch.id}
                to={`/t/${tenant.slug}/${branch.slug}`}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/3 transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                {branch.imageUrl ? (
                  <img src={branch.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                ) : (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <IconGrid className="h-6 w-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{branch.name}</p>
                  {branch.address && <p className="truncate text-sm text-slate-500 dark:text-slate-400">{branch.address}</p>}
                </div>
                <IconArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <BlogListSection tenant={tenant} blogs={blogs} />

      <ContactForm tenantId={tenant.id} branchId={null} />
    </main>
  )
}
