import { geohashForLocation } from 'geofire-common'
import { collection, doc, GeoPoint, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { db } from '../../../firebase/client'
import { LocationPicker, type LatLng } from '../../../maps/LocationPicker'
import type { Branch, CoordinatorOption } from './types'

const inputClass =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800'

interface BranchFormProps {
  tenantId: string
  tenant: { slug: string; name: string; visibility: 'public' | 'hidden'; status: 'active' | 'blocked' }
  branch?: Branch
  coordinators: CoordinatorOption[]
  isGlobalCoordinator: boolean
  onDone: () => void
}

export function BranchForm({ tenantId, tenant, branch, coordinators, isGlobalCoordinator, onDone }: BranchFormProps) {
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
      // Best-effort, global-coordinator-only — not rule-enforced (Firestore has no unique-field
      // constraint), so a simultaneous create by two global coordinators on the same slug could
      // still both succeed. Skipped for branch coordinators: their rule access is scoped to their
      // own branchId (not a blanket tenant grant like a global coordinator's), so a query with no
      // documentId/branchId filter is unprovable for them and would be rejected outright — and
      // they can only ever edit their own already-existing branch anyway, never create a new one,
      // so the slug-collision risk this guards against doesn't apply to them the same way.
      if (isGlobalCoordinator) {
        const dupes = await getDocs(query(collection(db, 'tenants', tenantId, 'branches'), where('slug', '==', slug)))
        if (dupes.docs.some((d) => d.id !== branch?.id)) {
          setError(`Slug "${slug}" is already used by another branch in this tenant.`)
          setSaving(false)
          return
        }
      }

      const ref = branch
        ? doc(db, 'tenants', tenantId, 'branches', branch.id)
        : doc(collection(db, 'tenants', tenantId, 'branches'))
      await setDoc(
        ref,
        {
          slug,
          tenantId,
          // Denormalized so the public collection-group "near me" search can filter without a
          // cross-document get() — see the comment on the `{path=**}/branches` rule for why.
          tenantVisibility: tenant.visibility,
          tenantStatus: tenant.status,
          tenantSlug: tenant.slug,
          tenantName: tenant.name,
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
    <Card as="form" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {branch ? 'Edit branch' : 'New branch'}
      </h2>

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
        Image URL
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" className={inputClass} />
      </label>

      <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
        Display address (optional, shown to visitors)
        <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
      </label>

      <LocationPicker value={location} onChange={setLocation} />

      <fieldset className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <legend className="px-1 text-sm font-medium text-slate-700 dark:text-slate-200">Coordinator</legend>
        {coordinators.length > 0 && (
          <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            Pick an existing coordinator
            <select value={coordinatorUid} onChange={(e) => applyCoordinatorSelection(e.target.value)} className={inputClass}>
              <option value="">— type in manually —</option>
              {coordinators.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">Coordinator name</span>
            <input
              required
              placeholder="Name"
              value={coordinatorName}
              onChange={(e) => setCoordinatorName(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">Coordinator phone</span>
            <input
              placeholder="Phone"
              value={coordinatorPhone}
              onChange={(e) => setCoordinatorPhone(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">Coordinator email</span>
            <input
              required
              type="email"
              placeholder="Email"
              value={coordinatorEmail}
              onChange={(e) => setCoordinatorEmail(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>
      </fieldset>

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
          {saving ? 'Saving…' : 'Save branch'}
        </button>
        <button type="button" onClick={onDone} className={buttonVariants('ghost', 'md')}>
          Cancel
        </button>
      </div>
    </Card>
  )
}
