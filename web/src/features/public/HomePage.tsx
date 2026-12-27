import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useNearestBranches } from '../../maps/useNearestBranches'
import { getPublicTenants, type Tenant } from './queries'

export function HomePage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const { results, loading, error, search } = useNearestBranches()

  useEffect(() => {
    getPublicTenants().then(setTenants)
  }, [])

  function findNearMe() {
    setLocationError(null)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        search({ lat: position.coords.latitude, lng: position.coords.longitude })
      },
      () => {
        setLocating(false)
        setLocationError('Could not get your location. You can still browse the directory below.')
      },
    )
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-10 px-6 py-16">
      <div className="flex flex-col items-center gap-4 text-center">
        <h1 className="text-4xl font-semibold tracking-tight">Campus Compass</h1>
        <p className="text-slate-500 dark:text-slate-400">
          Find the nearest campus and the right person to contact for directions.
        </p>
        <button
          type="button"
          onClick={findNearMe}
          disabled={locating || loading}
          className="rounded-md bg-blue-900 px-5 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {locating || loading ? 'Searching…' : 'Find a campus near me'}
        </button>
        {(locationError || error) && <p className="text-sm text-red-600">{locationError ?? error}</p>}
      </div>

      {results.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Nearest campuses</h2>
          <ul className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
            {results.map((r) => (
              <li key={r.branchId} className="flex items-center justify-between py-3">
                <div>
                  <Link
                    to={`/t/${r.tenantSlug}/${r.branchSlug}`}
                    className="font-medium text-blue-900 hover:underline dark:text-blue-300"
                  >
                    {r.name}
                  </Link>
                  <p className="text-sm text-slate-500">{r.tenantName}</p>
                </div>
                <span className="text-sm text-slate-400">{r.distanceKm.toFixed(1)} km</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">All churches</h2>
        <ul className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
          {tenants.map((tenant) => (
            <li key={tenant.id} className="py-3">
              <Link to={`/t/${tenant.slug}`} className="font-medium text-blue-900 hover:underline dark:text-blue-300">
                {tenant.name}
              </Link>
            </li>
          ))}
          {tenants.length === 0 && <p className="py-3 text-sm text-slate-400">No churches listed yet.</p>}
        </ul>
      </section>
    </main>
  )
}
