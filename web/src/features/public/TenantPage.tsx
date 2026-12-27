import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { getPublishedBranches, getTenantBySlug, type PublicBranch, type Tenant } from './queries'

export function TenantPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>()
  const [tenant, setTenant] = useState<Tenant | null | undefined>(undefined)
  const [branches, setBranches] = useState<PublicBranch[]>([])

  useEffect(() => {
    if (!tenantSlug) return
    getTenantBySlug(tenantSlug).then((found) => {
      setTenant(found)
      if (found) getPublishedBranches(found.id).then(setBranches)
    })
  }, [tenantSlug])

  if (tenant === undefined) {
    return <main className="p-10 text-center text-slate-400">Loading…</main>
  }
  if (tenant === null) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-8 px-6 py-16">
      <div className="flex flex-col items-center gap-3 text-center">
        {tenant.logoUrl && <img src={tenant.logoUrl} alt="" className="h-16 w-16 rounded-full object-cover" />}
        <h1 className="text-3xl font-semibold">{tenant.name}</h1>
        {tenant.footerConfig?.address && <p className="text-slate-500">{tenant.footerConfig.address}</p>}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Campuses</h2>
        <ul className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
          {branches.map((branch) => (
            <li key={branch.id} className="flex items-center gap-4 py-3">
              {branch.imageUrl && (
                <img src={branch.imageUrl} alt="" className="h-12 w-12 rounded-md object-cover" />
              )}
              <div>
                <Link
                  to={`/t/${tenant.slug}/${branch.slug}`}
                  className="font-medium text-blue-900 hover:underline dark:text-blue-300"
                >
                  {branch.name}
                </Link>
                {branch.address && <p className="text-sm text-slate-500">{branch.address}</p>}
              </div>
            </li>
          ))}
          {branches.length === 0 && <p className="py-3 text-sm text-slate-400">No campuses listed yet.</p>}
        </ul>
      </section>
    </main>
  )
}
