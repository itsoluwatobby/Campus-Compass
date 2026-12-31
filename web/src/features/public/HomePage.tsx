import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { MarketingFooter } from '../../components/MarketingFooter'
import { MarketingHeader } from '../../components/MarketingHeader'
import { Card } from '../../components/ui/Card'
import { buttonVariants } from '../../components/ui/buttonVariants'
import { IconArrowRight, IconBuilding, IconGrid, IconLocation, IconMapPin, IconMessageCircle, IconSearch } from '../../components/icons'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { useNearestLocations } from '../../maps/useNearestLocations'
import { AddressSearchBox } from './AddressSearchBox'
import { CapacityBadge } from './CapacityBadge'
import { getPublicLocationCount, getPublicTenants, type Tenant } from './queries'

const STEPS = [
  {
    icon: IconLocation,
    title: 'Share your location',
    body: 'One tap and we find every published campus near you — no account, no sign-in.',
  },
  {
    icon: IconMapPin,
    title: 'Pick the closest one',
    body: 'Compare distances at a glance and open the campus that actually makes sense to visit.',
  },
  {
    icon: IconMessageCircle,
    title: 'Get there, or ask first',
    body: 'Tap for turn-by-turn directions, or message a contact on email, phone, or WhatsApp.',
  },
]

const FAQ_ITEMS = [
  {
    question: 'Is Campus Compass free to use?',
    answer:
      'Yes. Searching the directory, finding the nearest campus, and contacting a coordinator are all free — no account or sign-in required.',
  },
  {
    question: 'Do I need to create an account to search?',
    answer:
      'No. Browsing, searching, and getting directions all work without signing up. Accounts are only needed by organization coordinators managing their listings.',
  },
  {
    question: 'How accurate are the distances shown?',
    answer:
      "Distances are calculated from your device's shared location (or the address you search) to each published campus, so accuracy depends on how precise that location is.",
  },
  {
    question: 'Can I contact a campus directly?',
    answer: 'Yes. Every campus page lists a coordinator you can reach by email, phone, or WhatsApp before you travel there.',
  },
  {
    question: 'How do I list my organization on Campus Compass?',
    answer: 'Organization coordinators can sign in from the header and set up their campuses, contacts, and capacity status for visitors to find.',
  },
  {
    question: 'Is my location data stored anywhere?',
    answer: 'No. Your location is used only in your browser to calculate distances for that search and is never saved to our servers.',
  },
]

const DIRECTORY_PREVIEW_LIMIT = 15

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function HomePage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [locationCount, setLocationCount] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showAllTenants, setShowAllTenants] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const { results, loading, error, search } = useNearestLocations()
  const resultsRef = useRef<HTMLDivElement>(null)

  useDocumentMeta({
    title: 'Campus Compass — Find the nearest campus',
    description:
      'Search organizations and campuses, find the nearest one to your location, and get directions or contact the right coordinator — no sign-in required.',
    structuredData: {
      '@type': 'WebSite',
      name: 'Campus Compass',
      url: window.location.origin,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${window.location.origin}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  })

  useEffect(() => {
    getPublicTenants().then(setTenants)
    // Best-effort stat — never let a transient failure (e.g. a missing index) surface as an
    // unhandled rejection; just leave the count as its '—' placeholder.
    getPublicLocationCount()
      .then(setLocationCount)
      .catch((err) => console.error('Failed to load public location count:', err))
  }, [])

  useEffect(() => {
    if (results.length > 0) {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [results])

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return tenants
    return tenants.filter((t) => t.name.toLowerCase().includes(q))
  }, [tenants, searchQuery])

  const shuffledTenants = useMemo(() => shuffle(tenants), [tenants])

  const isSearchingDirectory = searchQuery.trim().length > 0
  const visibleTenants = isSearchingDirectory
    ? filteredTenants
    : showAllTenants
      ? shuffledTenants
      : shuffledTenants.slice(0, DIRECTORY_PREVIEW_LIMIT)
  const canViewAllTenants = !isSearchingDirectory && !showAllTenants && shuffledTenants.length > DIRECTORY_PREVIEW_LIMIT

  function findNearMe() {
    if (!navigator.geolocation) {
      setLocationError('Your browser does not support location search. You can still browse the directory below.')
      return
    }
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

  const searching = locating || loading

  return (
    <div className="flex min-h-svh flex-col bg-white dark:bg-slate-950">
      <MarketingHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-linear-to-b from-brand-50 via-white to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-40 -z-10 flex justify-center opacity-40 blur-3xl"
        >
          <div className="h-80 w-xl rounded-full bg-linear-to-tr from-brand-400 to-accent-400" />
        </div>
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 pb-20 pt-16 text-center sm:pt-24">
          <span className="animate-fade-in inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-4 py-1.5 text-sm font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300">
            <IconBuilding className="h-4 w-4" /> A directory for organizations &amp; campuses
          </span>
          <h1 className="animate-fade-up text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl dark:text-white">
            Find your nearest campus, <span className="text-brand-600 dark:text-brand-400">in seconds.</span>
          </h1>
          <p className="animate-fade-up max-w-2xl text-balance text-lg text-slate-600 [animation-delay:100ms] dark:text-slate-400">
            Search any organization's campuses, see which one is closest to you, and reach the right contact for
            directions — no account required.
          </p>

          <div className="animate-fade-up flex w-full max-w-xl flex-col items-center gap-3 [animation-delay:200ms] sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={findNearMe}
              disabled={searching}
              className={buttonVariants('primary', 'lg', 'w-full sm:w-auto')}
            >
              <IconLocation className="h-5 w-5" />
              {searching ? 'Finding campuses…' : 'Find a campus near me'}
            </button>
            <a href="#directory" className={buttonVariants('outline', 'lg', 'w-full sm:w-auto')}>
              Browse directory
              <IconArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="animate-fade-up w-full [animation-delay:250ms]">
            <AddressSearchBox onResolve={search} disabled={searching} />
          </div>

          {(locationError || error) && <p className="text-sm text-red-600">{locationError ?? error}</p>}

          <dl className="animate-fade-up mt-4 grid grid-cols-2 gap-8 [animation-delay:300ms] sm:grid-cols-2">
            <div>
              <dt className="text-3xl font-bold text-slate-900 dark:text-white">{tenants.length || '—'}</dt>
              <dd className="text-sm text-slate-500 dark:text-slate-400">Organizations listed</dd>
            </div>
            <div>
              <dt className="text-3xl font-bold text-slate-900 dark:text-white">{locationCount ?? '—'}</dt>
              <dd className="text-sm text-slate-500 dark:text-slate-400">Campuses to find</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Nearest results, only once a search has run */}
      {results.length > 0 && (
        <section ref={resultsRef} className="mx-auto w-full max-w-5xl px-6 py-12">
          <h2 className="mb-6 text-2xl font-bold text-slate-900 dark:text-white">Nearest to you</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((r) => (
              <Link key={r.locationId} to={`/t/${r.tenantSlug}/${r.locationSlug}`}>
                <Card hover className="flex h-full flex-col gap-3">
                  <div className="flex items-start gap-3">
                    {r.imageUrl ? (
                      <img src={r.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                        <IconGrid className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{r.name}</p>
                      <p className="truncate text-sm text-slate-500 dark:text-slate-400">{r.tenantName}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                      {r.distanceKm.toFixed(1)} km
                    </span>
                  </div>
                  {(r.address || r.capacityStatus) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {r.address && <p className="min-w-0 truncate text-sm text-slate-500 dark:text-slate-400">{r.address}</p>}
                      <CapacityBadge status={r.capacityStatus} scheme="site" />
                    </div>
                  )}
                  <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand-600 dark:text-brand-400">
                    View campus <IconArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">How it works</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <div key={title} className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/20">
                  <Icon className="h-6 w-6" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                  Step {i + 1}
                </p>
                <h3 className="font-semibold text-slate-900 dark:text-white">{title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Directory */}
      <section id="directory" className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Browse all organizations</h2>
            <p className="text-slate-500 dark:text-slate-400">Pick one to see its campuses, blogs, and contact info.</p>
          </div>
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Search organizations</span>
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name…"
              className="w-full rounded-full border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
        </div>

        {visibleTenants.length > 0 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleTenants.map((tenant) => (
                <Link key={tenant.id} to={`/t/${tenant.slug}`}>
                  <Card hover className="flex h-full flex-col gap-3">
                    <div className="flex items-center gap-3">
                      {tenant.logoUrl ? (
                        <img src={tenant.logoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                          <IconBuilding className="h-5 w-5" />
                        </div>
                      )}
                      <p className="font-semibold text-slate-900 dark:text-white">{tenant.name}</p>
                    </div>
                    <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand-600 dark:text-brand-400">
                      View campuses <IconArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Card>
                </Link>
              ))}
            </div>
            {canViewAllTenants && (
              <div className="mt-8 flex justify-center">
                <button type="button" onClick={() => setShowAllTenants(true)} className={buttonVariants('outline', 'md')}>
                  View all {tenants.length} organizations
                  <IconArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        ) : (
          <Card className="py-12 text-center text-slate-400">
            {tenants.length === 0 ? 'No organizations listed yet — check back soon.' : 'No organizations match your search.'}
          </Card>
        )}
      </section>

      {/* FAQ */}
      <section id="faq" className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Frequently asked questions
          </h2>
          <div className="mt-10 flex flex-col gap-3">
            {FAQ_ITEMS.map(({ question, answer }) => (
              <details
                key={question}
                className="group rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden dark:text-white">
                  {question}
                  <IconArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  )
}
