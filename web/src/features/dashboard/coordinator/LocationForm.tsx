import { geohashForLocation } from 'geofire-common'
import { collection, doc, GeoPoint, serverTimestamp, setDoc } from 'firebase/firestore'
import { useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { locationsReserveSlug } from '../../../firebase/callables'
import { db } from '../../../firebase/client'
import { LocationPicker, type LatLng } from '../../../maps/LocationPicker'
import { ContactsEditor } from './ContactsEditor'
import { GalleryEditor } from './GalleryEditor'
import { HoursEditor } from './HoursEditor'
import { ReviewsModeration } from './ReviewsModeration'
import { ServiceScheduleEditor } from './ServiceScheduleEditor'
import type { Branch, CapacityStatus, CoordinatorOption, Location, WeeklyHours } from './types'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface LocationFormProps {
  tenantId: string
  tenant: { slug: string; name: string; visibility: 'public' | 'hidden'; status: 'active' | 'blocked' }
  branchId: string
  location?: Location
  duplicateFrom?: Location
  branches: Branch[]
  coordinators: CoordinatorOption[]
  isGlobalCoordinator: boolean
  onDone: () => void
}

export function LocationForm({
  tenantId,
  tenant,
  branchId,
  location,
  duplicateFrom,
  branches,
  coordinators,
  isGlobalCoordinator,
  onDone,
}: LocationFormProps) {
  const source = location ?? duplicateFrom
  const isDuplicate = !location && !!duplicateFrom

  const [selectedBranchId, setSelectedBranchId] = useState(branchId)
  const [name, setName] = useState(source ? `${source.name}${isDuplicate ? ' (copy)' : ''}` : '')
  const [slug, setSlug] = useState(isDuplicate ? '' : (source?.slug ?? ''))
  const [imageUrl, setImageUrl] = useState(source?.imageUrl ?? '')
  const [galleryUrls, setGalleryUrls] = useState<string[]>(source?.galleryUrls ?? [])
  const [address, setAddress] = useState(source?.address ?? '')
  const [hours, setHours] = useState<WeeklyHours | null>(source?.hours ?? null)
  const [capacityStatus, setCapacityStatus] = useState<CapacityStatus | ''>(source?.capacityStatus ?? '')
  const [geo, setGeo] = useState<LatLng | null>(isDuplicate ? null : (source?.location ?? null))
  const [contacts, setContacts] = useState(source?.contacts ?? [])
  const [isPublished, setIsPublished] = useState(isDuplicate ? false : (source?.isPublished ?? false))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!geo) {
      setError('Pick a location on the map.')
      return
    }
    if (!name.trim()) {
      setError('Enter a location name.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      // Reserves the slug tenant-wide (not just within this branch — the public lookup isn't
      // branch-scoped either) via a transactional Cloud Function, closing both the wrong-scope
      // and the race-condition gaps the old per-branch client query had. Only needed when the
      // slug is actually new: a fresh create, or an edit that's changing the slug. Skipped for
      // location coordinators, same as before — they can only ever edit their own
      // already-existing location, never create one or rename it in practice.
      const slugIsNew = !location || location.slug !== slug
      if (isGlobalCoordinator && slugIsNew) {
        try {
          await locationsReserveSlug({ tenantId, slug })
        } catch (err) {
          setError(err instanceof Error ? err.message : `Slug "${slug}" is already used by another location in this organization.`)
          setSaving(false)
          return
        }
      }

      const ref = location
        ? doc(db, 'tenants', tenantId, 'branches', selectedBranchId, 'locations', location.id)
        : doc(collection(db, 'tenants', tenantId, 'branches', selectedBranchId, 'locations'))
      await setDoc(
        ref,
        {
          slug,
          tenantId,
          branchId: selectedBranchId,
          // Denormalized so the public collection-group "near me" search can filter without a
          // cross-document get() — see the comment on the `{path=**}/locations` rule for why.
          // branchName specifically also exists so the public tenant page can group locations by
          // branch without ever listing `branches` itself, which is staff-only (no public rule).
          branchName: branches.find((b) => b.id === selectedBranchId)?.name ?? selectedBranchId,
          tenantVisibility: tenant.visibility,
          tenantStatus: tenant.status,
          tenantSlug: tenant.slug,
          tenantName: tenant.name,
          name: name.trim(),
          imageUrl: imageUrl || null,
          galleryUrls: galleryUrls.map((u) => u.trim()).filter(Boolean),
          address: address || null,
          hours,
          capacityStatus: capacityStatus || null,
          location: geo,
          geopoint: new GeoPoint(geo.lat, geo.lng),
          geohash: geohashForLocation([geo.lat, geo.lng]),
          contacts,
          isPublished,
          updatedAt: serverTimestamp(),
          ...(location ? {} : { createdAt: serverTimestamp() }),
        },
        { merge: true },
      )
      // A location's branch assignment never changes after creation (see locationIndex comment in
      // firestore.rules), so this only ever needs writing once, at create time.
      if (!location) {
        await setDoc(doc(db, 'tenants', tenantId, 'locationIndex', ref.id), { branchId: selectedBranchId })
      }
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save location.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card as="form" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {location ? 'Edit location' : isDuplicate ? 'Duplicate location' : 'New location'}
      </h2>

      {location ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Branch: <span className="font-medium">{branches.find((b) => b.id === branchId)?.name ?? branchId}</span>
        </p>
      ) : (
        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Branch
          <select value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className={inputClass}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Name
          <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Slug
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
        Cover image URL (optional)
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" className={inputClass} />
      </label>

      <GalleryEditor value={galleryUrls} onChange={setGalleryUrls} />

      <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
        Display address (optional, shown to visitors)
        <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
      </label>

      <LocationPicker value={geo} onChange={setGeo} />

      <HoursEditor value={hours} onChange={setHours} />

      <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
        Current capacity (optional, shown to visitors as a badge)
        <select
          value={capacityStatus}
          onChange={(e) => setCapacityStatus(e.target.value as CapacityStatus | '')}
          className={inputClass}
        >
          <option value="">Not shown</option>
          <option value="low">Low — plenty of room</option>
          <option value="moderate">Moderate</option>
          <option value="high">High — may be busy</option>
        </select>
      </label>

      <ContactsEditor value={contacts} onChange={setContacts} coordinatorOptions={coordinators} />

      {location && (
        <>
          <ServiceScheduleEditor tenantId={tenantId} branchId={branchId} locationId={location.id} tenant={tenant} />
          <ReviewsModeration tenantId={tenantId} branchId={branchId} locationId={location.id} />
        </>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
        />
        Published (visible to the public)
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={saving} className={buttonVariants('primary', 'md')}>
          {saving ? 'Saving…' : 'Save location'}
        </button>
        <button type="button" onClick={onDone} className={buttonVariants('ghost', 'md')}>
          Cancel
        </button>
      </div>
    </Card>
  )
}
