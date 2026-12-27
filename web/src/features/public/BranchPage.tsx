import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { directionsLink, mailtoLink, telLink, whatsappLink } from '../../lib/contactLinks'
import { getBranchBySlug, getTenantBySlug, type PublicBranch, type Tenant } from './queries'

export function BranchPage() {
  const { tenantSlug, branchSlug } = useParams<{ tenantSlug: string; branchSlug: string }>()
  const [tenant, setTenant] = useState<Tenant | null | undefined>(undefined)
  const [branch, setBranch] = useState<PublicBranch | null | undefined>(undefined)

  useEffect(() => {
    if (!tenantSlug || !branchSlug) return
    getTenantBySlug(tenantSlug).then((foundTenant) => {
      setTenant(foundTenant)
      if (!foundTenant) {
        setBranch(null)
        return
      }
      getBranchBySlug(foundTenant.id, branchSlug).then(setBranch)
    })
  }, [tenantSlug, branchSlug])

  if (tenant === undefined || branch === undefined) {
    return <main className="p-10 text-center text-slate-400">Loading…</main>
  }
  if (!tenant || !branch || !branch.isPublished) {
    return <Navigate to={tenant ? `/t/${tenant.slug}` : '/'} replace />
  }

  const { coordinator, location } = branch

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-6 px-6 py-16">
      {branch.imageUrl && <img src={branch.imageUrl} alt="" className="h-48 w-full rounded-lg object-cover" />}

      <div>
        <p className="text-sm text-slate-400">{tenant.name}</p>
        <h1 className="text-3xl font-semibold">{branch.name}</h1>
        {branch.address && <p className="text-slate-500">{branch.address}</p>}
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          href={directionsLink(location.lat, location.lng)}
          target="_blank"
          rel="noreferrer"
          className="rounded-md bg-blue-900 px-4 py-2 font-medium text-white hover:bg-blue-800"
        >
          Get directions
        </a>
        {coordinator.email && (
          <a
            href={mailtoLink(coordinator.email)}
            className="rounded-md border border-slate-300 px-4 py-2 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Email {coordinator.name || 'coordinator'}
          </a>
        )}
        {coordinator.phone && (
          <>
            <a
              href={telLink(coordinator.phone)}
              className="rounded-md border border-slate-300 px-4 py-2 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Call
            </a>
            <a
              href={whatsappLink(coordinator.phone, `Hi, I'm trying to find ${branch.name}.`)}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-slate-300 px-4 py-2 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              WhatsApp
            </a>
          </>
        )}
      </div>
    </main>
  )
}
