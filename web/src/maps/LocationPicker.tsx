import { APIProvider, Map, Marker, useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useState } from 'react'

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
const DEFAULT_CENTER = { lat: 40.7128, lng: -74.006 } // used only until a location is picked

export interface LatLng {
  lat: number
  lng: number
}

interface LocationPickerProps {
  value: LatLng | null
  onChange: (next: LatLng) => void
}

/**
 * Click or drag the pin to set a branch's coordinates. Uses raster rendering (no Map ID / vector
 * styling needed for simple pin-drop + geolocation) and the Geocoder (not the Places Autocomplete
 * widget, which Google is phasing out for new API customers) for the address search fallback.
 */
export function LocationPicker({ value, onChange }: LocationPickerProps) {
  if (!GOOGLE_MAPS_API_KEY) {
    return <p className="text-sm text-amber-600">Set VITE_GOOGLE_MAPS_API_KEY to enable the map picker.</p>
  }

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
      <LocationPickerInner value={value} onChange={onChange} />
    </APIProvider>
  )
}

function LocationPickerInner({ value, onChange }: LocationPickerProps) {
  const [search, setSearch] = useState('')
  const [searchError, setSearchError] = useState<string | null>(null)
  const geocoding = useMapsLibrary('geocoding')
  const map = useMap()

  async function handleSearch() {
    setSearchError(null)
    if (!geocoding || !search.trim()) return
    const geocoder = new geocoding.Geocoder()
    try {
      const { results } = await geocoder.geocode({ address: search })
      const first = results[0]
      if (!first) {
        setSearchError('No matching address found.')
        return
      }
      const loc = { lat: first.geometry.location.lat(), lng: first.geometry.location.lng() }
      onChange(loc)
      map?.panTo(loc)
      map?.setZoom(15)
    } catch {
      setSearchError('Address search failed.')
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {/* A plain div, not a <form> — this sits inside LocationForm's own outer <form>, and nested
          <form> elements are invalid HTML (and trigger a React hydration warning). Enter-to-search
          is handled via onKeyDown instead of form submit. */}
      <div className="flex gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSearch()
            }
          }}
          placeholder="Search an address…"
          className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <button
          type="button"
          onClick={handleSearch}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Search
        </button>
      </div>
      {searchError && <p className="text-xs text-red-600">{searchError}</p>}

      <div className="h-72 w-full overflow-hidden rounded-md border border-slate-200 dark:border-slate-800">
        <Map
          mapId={undefined}
          renderingType="RASTER"
          defaultCenter={value ?? DEFAULT_CENTER}
          defaultZoom={value ? 14 : 3}
          gestureHandling="greedy"
          disableDefaultUI={false}
          onClick={(e) => {
            if (e.detail.latLng) onChange(e.detail.latLng)
          }}
        >
          {value && (
            <Marker
              position={value}
              draggable
              onDragEnd={(e) => {
                const pos = e.latLng
                if (pos) onChange({ lat: pos.lat(), lng: pos.lng() })
              }}
            />
          )}
        </Map>
      </div>

      <p className="text-xs text-slate-400">
        {value ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : 'Click the map to drop a pin.'}
      </p>
    </div>
  )
}
