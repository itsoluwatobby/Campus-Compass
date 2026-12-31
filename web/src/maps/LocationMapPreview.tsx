import { APIProvider, Map, Marker } from '@vis.gl/react-google-maps'
import { IconMapPin } from '../components/icons'
import type { LatLng } from './LocationPicker'

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined

interface LocationMapPreviewProps {
  location: LatLng
  name: string
  className?: string
}

/**
 * Read-only pin preview for a public location page — distinct from LocationPicker (which is
 * click-to-set and dashboard-only). Degrades to a plain placeholder if no Maps key is configured,
 * same as LocationPicker, rather than breaking the public page for visitors.
 */
export function LocationMapPreview({ location, name, className = '' }: LocationMapPreviewProps) {
  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-400 tenant-dark:bg-slate-800 ${className}`}
      >
        <IconMapPin className="h-6 w-6" />
        <span className="text-xs">Map preview unavailable</span>
      </div>
    )
  }

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
      <div className={className}>
        <Map
          mapId={undefined}
          renderingType="RASTER"
          defaultCenter={location}
          defaultZoom={15}
          gestureHandling="cooperative"
          disableDefaultUI
          zoomControl
          fullscreenControl
        >
          <Marker position={location} title={name} />
        </Map>
      </div>
    </APIProvider>
  )
}
