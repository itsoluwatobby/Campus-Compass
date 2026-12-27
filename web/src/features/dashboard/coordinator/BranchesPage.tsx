import { collection, doc, documentId, getDoc, getDocs, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconEye, IconGrid, IconMapPin } from '../../../components/icons'
import { onSnapshotInChunks } from '../../../firebase/chunkedIn'
import { db } from '../../../firebase/client'
import { getVisitCount } from '../../../lib/visits'
import { BranchForm } from './BranchForm'
import type { Branch, CoordinatorOption } from './types'

function VisitCount({ tenantId, branchId }: { tenantId: string; branchId: string }) {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    getVisitCount(tenantId, branchId).then(setCount)
  }, [tenantId, branchId])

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

export function BranchesPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const isGlobalCoordinator = claims.role === 'globalCoordinator'

  const [branches, setBranches] = useState<Branch[]>([])
  const [coordinators, setCoordinators] = useState<CoordinatorOption[]>([])
  const [tenant, setTenant] = useState<TenantSummary | null>(null)
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)

  useEffect(() => {
    getDoc(doc(db, 'tenants', tenantId)).then((snap) => {
      const data = snap.data()
      if (data) {
        setTenant({ slug: data.slug, name: data.name, visibility: data.visibility, status: data.status })
      }
    })
  }, [tenantId])

  useEffect(() => {
    if (!isGlobalCoordinator && claims.branchIds.length === 0) {
      setBranches([])
      return
    }

    const branchesRef = collection(db, 'tenants', tenantId, 'branches')

    if (isGlobalCoordinator) {
      return onSnapshot(query(branchesRef), (snap) => {
        setBranches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Branch, 'id'>) })))
      })
    }

    // documentId() 'in' queries cap at 10 values — a coordinator assigned to an 11th branch would
    // otherwise just silently disappear from their own dashboard with no error.
    return onSnapshotInChunks(branchesRef, documentId(), claims.branchIds, (docs) => {
      setBranches(docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Branch, 'id'>) })))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, claims.branchIds.join(',')])

  useEffect(() => {
    if (!isGlobalCoordinator) return
    const usersRef = collection(db, 'users')
    getDocs(query(usersRef, where('tenantId', '==', tenantId))).then((snap) => {
      setCoordinators(
        snap.docs.map((d) => ({
          uid: d.id,
          name: (d.data().displayName as string | undefined) ?? (d.data().email as string),
          email: d.data().email as string,
        })),
      )
    })
  }, [tenantId, isGlobalCoordinator])

  const editingBranch = editingId && editingId !== 'new' ? branches.find((b) => b.id === editingId) : undefined

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Branches</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Campuses visitors can find and get directions to.</p>
        </div>
        {isGlobalCoordinator && (
          <button type="button" onClick={() => setEditingId('new')} className={buttonVariants('primary', 'sm')}>
            New branch
          </button>
        )}
      </div>

      {editingId && tenant && (
        <BranchForm
          tenantId={tenantId}
          tenant={tenant}
          branch={editingBranch}
          coordinators={coordinators}
          isGlobalCoordinator={isGlobalCoordinator}
          onDone={() => setEditingId(null)}
        />
      )}

      {branches.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconMapPin className="h-8 w-8" />
          No branches yet.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map((branch) => (
            <Card key={branch.id} className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                {branch.imageUrl ? (
                  <img src={branch.imageUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                    <IconGrid className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-white">{branch.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">/{branch.slug}</p>
                </div>
                <span
                  className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    branch.isPublished
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {branch.isPublished ? 'Published' : 'Draft'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                <VisitCount tenantId={tenantId} branchId={branch.id} />
              </p>
              <button
                type="button"
                onClick={() => setEditingId(branch.id)}
                className={buttonVariants('outline', 'sm', 'mt-auto self-start')}
              >
                Edit
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
