import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useEffect, useState } from 'react'
import { buttonVariants } from '../../components/ui/buttonVariants'
import { IconSearch } from '../../components/icons'
import type { LatLng } from '../../maps/LocationPicker'

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
// useMapsLibrary() returns undefined both while the script is still loading and if it never
// loads at all (ad-blocker, offline, network policy) — with no way to tell those apart from its
// return value alone. Treating "still undefined after a few seconds" as a load failure converts
// the box from a silent no-op into a readable reason to use the "near me" button instead.
const MAPS_LOAD_TIMEOUT_MS = 6000

interface AddressSearchBoxProps {
  onResolve: (center: LatLng) => void
  disabled?: boolean
}

/**
 * "Search by city or address" — a text-based alternative to the GPS-based "near me" button, for
 * visitors checking a location before they travel there, or whose browser won't share GPS. Reuses
 * the same Geocoding API call already proven in LocationPicker's address search, just feeding the
 * resolved point into useNearestLocations() instead of the map.
 */
export function AddressSearchBox(props: AddressSearchBoxProps) {
  if (!GOOGLE_MAPS_API_KEY) return null
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
      <AddressSearchBoxInner {...props} />
    </APIProvider>
  )
}

function AddressSearchBoxInner({ onResolve, disabled }: AddressSearchBoxProps) {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const geocoding = useMapsLibrary('geocoding')

  useEffect(() => {
    if (geocoding) return
    const timer = window.setTimeout(() => setLoadFailed(true), MAPS_LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [geocoding])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    if (!geocoding) {
      setError('Search is unavailable right now — try "Find a campus near me" instead.')
      return
    }
    setSearching(true)
    setError(null)
    try {
      const geocoder = new geocoding.Geocoder()
      const { results } = await geocoder.geocode({ address: query })
      const first = results[0]
      if (!first) {
        setError('No matching location found.')
        return
      }
      onResolve({ lat: first.geometry.location.lat(), lng: first.geometry.location.lng() })
    } catch {
      setError('Search failed.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-xl flex-col items-center gap-2 sm:flex-row">
      <label className="relative w-full flex-1">
        <span className="sr-only">Search by city or address</span>
        <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Or search by city or address…"
          disabled={disabled || searching}
          className="w-full rounded-full border border-slate-300 bg-white py-2.5 pl-9 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900"
        />
      </label>
      <button type="submit" disabled={disabled || searching} className={buttonVariants('outline', 'md', 'w-full sm:w-auto')}>
        {searching ? 'Searching…' : 'Search'}
      </button>
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
      {!error && loadFailed && !geocoding && (
        <p className="w-full text-xs text-slate-400">Address search didn't load — try "Find a campus near me" instead.</p>
      )}
    </form>
  )
}
