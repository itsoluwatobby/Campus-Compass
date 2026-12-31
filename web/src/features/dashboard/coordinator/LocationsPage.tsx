import { collection, doc, documentId, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconEye, IconGrid, IconMapPin } from '../../../components/icons'
import { getDocsInChunks } from '../../../firebase/chunkedIn'
import { db } from '../../../firebase/client'
import { getVisitCount } from '../../../lib/visits'
import { LocationForm } from './LocationForm'
import type { Branch, CoordinatorOption, Location } from './types'

function VisitCount({ tenantId, branchId, locationId }: { tenantId: string; branchId: string; locationId: string }) {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    getVisitCount(tenantId, branchId, locationId).then(setCount)
  }, [tenantId, branchId, locationId])

  if (count === null) return null
  return (
    <span className="inline-flex items-center gap-1">
      <IconEye className="h-3.5 w-3.5" /> {count} unique visit{count === 1 ? '' : 's'}
    </span>
  )
}

interface TenantSummary {
  slug: string
  name: string
  visibility: 'public' | 'hidden'
  status: 'active' | 'blocked'
}

interface BranchGroup {
  branch: Branch
  locations: Location[]
}

interface EditingState {
  branchId: string
  location?: Location
  duplicateFrom?: Location
}

export function LocationsPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const isGlobalCoordinator = claims.role === 'globalCoordinator'

  const [tenant, setTenant] = useState<TenantSummary | null>(null)
  const [groups, setGroups] = useState<BranchGroup[]>([])
  const [coordinators, setCoordinators] = useState<CoordinatorOption[]>([])
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [newBranchName, setNewBranchName] = useState('')
  const [creatingBranch, setCreatingBranch] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  // locationId -> branchId, so a bulk action can resolve each selected location's doc path
  // (tenants/{t}/branches/{b}/locations/{l}) without a second lookup.
  const [selectedLocations, setSelectedLocations] = useState<Map<string, string>>(new Map())
  const [bulkBusy, setBulkBusy] = useState(false)

  useEffect(() => {
    getDoc(doc(db, 'tenants', tenantId)).then((snap) => {
      const data = snap.data()
      if (data) {
        setTenant({ slug: data.slug, name: data.name, visibility: data.visibility, status: data.status })
      }
    })
  }, [tenantId])

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (isGlobalCoordinator) {
        const branchesSnap = await getDocs(collection(db, 'tenants', tenantId, 'branches'))
        const withLocations = await Promise.all(
          branchesSnap.docs.map(async (branchDoc) => {
            const branch = { id: branchDoc.id, ...(branchDoc.data() as Omit<Branch, 'id'>) }
            const locSnap = await getDocs(collection(db, 'tenants', tenantId, 'branches', branch.id, 'locations'))
            return { branch, locations: locSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Location, 'id'>) })) }
          }),
        )
        if (!cancelled) setGroups(withLocations)
      } else {
        if (claims.locationIds.length === 0) {
          if (!cancelled) setGroups([])
          return
        }
        // A Location Coordinator's locationIds can span several branches — resolve which branch
        // each belongs to via the locationIndex lookup (see firestore.rules for why), then run the
        // normal scoped per-branch location query for each.
        const indexDocs = await getDocsInChunks(
          collection(db, 'tenants', tenantId, 'locationIndex'),
          documentId(),
          claims.locationIds,
        )
        const locationIdsByBranch = new Map<string, string[]>()
        for (const d of indexDocs) {
          const branchId = (d.data() as { branchId: string }).branchId
          locationIdsByBranch.set(branchId, [...(locationIdsByBranch.get(branchId) ?? []), d.id])
        }
        const withLocations = await Promise.all(
          Array.from(locationIdsByBranch.entries()).map(async ([branchId, locationIds]) => {
            const branchDoc = await getDoc(doc(db, 'tenants', tenantId, 'branches', branchId))
            const branch = { id: branchId, ...(branchDoc.data() as Omit<Branch, 'id'>) }
            const locDocs = await getDocsInChunks(
              collection(db, 'tenants', tenantId, 'branches', branchId, 'locations'),
              documentId(),
              locationIds,
            )
            return { branch, locations: locDocs.map((d) => ({ id: d.id, ...(d.data() as Omit<Location, 'id'>) })) }
          }),
        )
        if (!cancelled) setGroups(withLocations)
      }
    }
    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, claims.locationIds.join(','), reloadKey])

  useEffect(() => {
    if (!isGlobalCoordinator) return
    getDocs(query(collection(db, 'users'), where('tenantId', '==', tenantId))).then((snap) => {
      setCoordinators(
        snap.docs.map((d) => ({
          uid: d.id,
          name: (d.data().displayName as string | undefined) ?? (d.data().email as string),
          email: d.data().email as string,
        })),
      )
    })
  }, [tenantId, isGlobalCoordinator])

  function refresh() {
    setReloadKey((k) => k + 1)
  }

  function toggleLocationSelected(locationId: string, branchId: string) {
    setSelectedLocations((prev) => {
      const next = new Map(prev)
      if (next.has(locationId)) next.delete(locationId)
      else next.set(locationId, branchId)
      return next
    })
  }

  async function bulkSetPublished(isPublished: boolean) {
    if (selectedLocations.size === 0) return
    setBulkBusy(true)
    try {
      await Promise.all(
        Array.from(selectedLocations.entries()).map(([locationId, branchId]) =>
          setDoc(
            doc(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId),
            { isPublished, updatedAt: serverTimestamp() },
            { merge: true },
          ),
        ),
      )
      setSelectedLocations(new Map())
      refresh()
    } finally {
      setBulkBusy(false)
    }
  }

  async function createBranch(e: React.FormEvent) {
    e.preventDefault()
    if (!newBranchName.trim()) return
    setCreatingBranch(true)
    try {
      await setDoc(doc(collection(db, 'tenants', tenantId, 'branches')), {
        name: newBranchName.trim(),
        tenantId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      setNewBranchName('')
      refresh()
    } finally {
      setCreatingBranch(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Locations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Campuses visitors can find and get directions to.</p>
        </div>
        {isGlobalCoordinator && selectedLocations.size > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500 dark:text-slate-400">{selectedLocations.size} selected</span>
            <button type="button" disabled={bulkBusy} onClick={() => bulkSetPublished(true)} className={buttonVariants('outline', 'sm')}>
              Publish selected
            </button>
            <button type="button" disabled={bulkBusy} onClick={() => bulkSetPublished(false)} className={buttonVariants('outline', 'sm')}>
              Unpublish selected
            </button>
          </div>
        )}
      </div>

      {isGlobalCoordinator && (
        <Card as="form" onSubmit={createBranch} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            New branch name
            <input
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="e.g. Downtown Campus"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <button type="submit" disabled={creatingBranch} className={buttonVariants('outline', 'md')}>
            {creatingBranch ? 'Creating…' : 'Create branch'}
          </button>
        </Card>
      )}

      {editing && tenant && (
        <LocationForm
          tenantId={tenantId}
          tenant={tenant}
          branchId={editing.branchId}
          location={editing.location}
          duplicateFrom={editing.duplicateFrom}
          branches={groups.map((g) => g.branch)}
          coordinators={coordinators}
          isGlobalCoordinator={isGlobalCoordinator}
          onDone={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}

      {groups.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconMapPin className="h-8 w-8" />
          No branches yet.
        </Card>
      ) : (
        groups.map(({ branch, locations }) => (
          <section key={branch.id} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{branch.name}</h2>
              {isGlobalCoordinator && (
                <button
                  type="button"
                  onClick={() => setEditing({ branchId: branch.id })}
                  className={buttonVariants('primary', 'sm')}
                >
                  New location
                </button>
              )}
            </div>

            {locations.length === 0 ? (
              <Card className="flex flex-col items-center gap-2 py-8 text-center text-slate-400">
                <IconMapPin className="h-6 w-6" />
                No locations yet in this branch.
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {locations.map((location) => (
                  <Card key={location.id} className="flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      {isGlobalCoordinator && (
                        <input
                          type="checkbox"
                          checked={selectedLocations.has(location.id)}
                          onChange={() => toggleLocationSelected(location.id, branch.id)}
                          aria-label={`Select ${location.name}`}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
                        />
                      )}
                      {location.imageUrl ? (
                        <img src={location.imageUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                          <IconGrid className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">{location.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">/{location.slug}</p>
                      </div>
                      <span
                        className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                          location.isPublished
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {location.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      <VisitCount tenantId={tenantId} branchId={branch.id} locationId={location.id} />
                    </p>
                    <div className="mt-auto flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing({ branchId: branch.id, location })}
                        className={buttonVariants('outline', 'sm')}
                      >
                        Edit
                      </button>
                      {isGlobalCoordinator && (
                        <button
                          type="button"
                          onClick={() => setEditing({ branchId: branch.id, duplicateFrom: location })}
                          className={buttonVariants('ghost', 'sm')}
                        >
                          Duplicate
                        </button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  )
}
