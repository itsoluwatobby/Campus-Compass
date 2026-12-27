import { geohashForLocation } from 'geofire-common'
import { collection, doc, GeoPoint, serverTimestamp, setDoc } from 'firebase/firestore'
import { useState } from 'react'
import { db } from '../../../firebase/client'
import { LocationPicker, type LatLng } from '../../../maps/LocationPicker'
import type { Branch, CoordinatorOption } from './types'

interface BranchFormProps {
  tenantId: string
  branch?: Branch
  coordinators: CoordinatorOption[]
  onDone: () => void
}

export function BranchForm({ tenantId, branch, coordinators, onDone }: BranchFormProps) {
  const [name, setName] = useState(branch?.name ?? '')
  const [slug, setSlug] = useState(branch?.slug ?? '')
  const [imageUrl, setImageUrl] = useState(branch?.imageUrl ?? '')
  const [address, setAddress] = useState(branch?.address ?? '')
  const [location, setLocation] = useState<LatLng | null>(branch?.location ?? null)
  const [coordinatorUid, setCoordinatorUid] = useState(branch?.coordinator.uid ?? '')
  const [coordinatorName, setCoordinatorName] = useState(branch?.coordinator.name ?? '')
  const [coordinatorPhone, setCoordinatorPhone] = useState(branch?.coordinator.phone ?? '')
  const [coordinatorEmail, setCoordinatorEmail] = useState(branch?.coordinator.email ?? '')
  const [isPublished, setIsPublished] = useState(branch?.isPublished ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function applyCoordinatorSelection(uid: string) {
    setCoordinatorUid(uid)
    const picked = coordinators.find((c) => c.uid === uid)
    if (picked) {
      setCoordinatorName(picked.name)
      setCoordinatorEmail(picked.email)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!location) {
      setError('Pick a location on the map.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const ref = branch
        ? doc(db, 'tenants', tenantId, 'branches', branch.id)
        : doc(collection(db, 'tenants', tenantId, 'branches'))
      await setDoc(
        ref,
        {
          slug,
          tenantId,
          name,
          imageUrl: imageUrl || null,
          address: address || null,
          location,
          geopoint: new GeoPoint(location.lat, location.lng),
          geohash: geohashForLocation([location.lat, location.lng]),
          coordinator: {
            name: coordinatorName,
            phone: coordinatorPhone,
            email: coordinatorEmail,
            uid: coordinatorUid || null,
          },
          isPublished,
          updatedAt: serverTimestamp(),
          ...(branch ? {} : { createdAt: serverTimestamp() }),
        },
        { merge: true },
      )
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branch.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-md border border-slate-200 p-4 dark:border-slate-800"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Slug
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Image URL
        <input
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://…"
          className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Display address (optional, shown to visitors)
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
        />
      </label>

      <LocationPicker value={location} onChange={setLocation} />

      <fieldset className="flex flex-col gap-3 rounded-md border border-slate-200 p-3 dark:border-slate-800">
        <legend className="px-1 text-sm font-medium">Coordinator</legend>
        {coordinators.length > 0 && (
          <label className="flex flex-col gap-1 text-sm">
            Pick an existing coordinator
            <select
              value={coordinatorUid}
              onChange={(e) => applyCoordinatorSelection(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">— type in manually —</option>
              {coordinators.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="grid grid-cols-3 gap-3">
          <input
            required
            placeholder="Name"
            value={coordinatorName}
            onChange={(e) => setCoordinatorName(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            placeholder="Phone"
            value={coordinatorPhone}
            onChange={(e) => setCoordinatorPhone(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={coordinatorEmail}
            onChange={(e) => setCoordinatorEmail(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
        Published (visible to the public)
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-blue-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save branch'}
        </button>
        <button type="button" onClick={onDone} className="text-sm text-slate-500 hover:underline">
          Cancel
        </button>
      </div>
    </form>
  )
}
