import { collection, documentId, getDocs, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { db } from '../../../firebase/client'
import { BranchForm } from './BranchForm'
import type { Branch, CoordinatorOption } from './types'

export function BranchesPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const isGlobalCoordinator = claims.role === 'globalCoordinator'

  const [branches, setBranches] = useState<Branch[]>([])
  const [coordinators, setCoordinators] = useState<CoordinatorOption[]>([])
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)

  useEffect(() => {
    if (!isGlobalCoordinator && claims.branchIds.length === 0) {
      setBranches([])
      return
    }

    const branchesRef = collection(db, 'tenants', tenantId, 'branches')
    const q = isGlobalCoordinator
      ? query(branchesRef)
      : query(branchesRef, where(documentId(), 'in', claims.branchIds.slice(0, 10)))

    return onSnapshot(q, (snap) => {
      setBranches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Branch, 'id'>) })))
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
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Branches</h1>
        {isGlobalCoordinator && (
          <button
            type="button"
            onClick={() => setEditingId('new')}
            className="rounded-md bg-blue-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-800"
          >
            New branch
          </button>
        )}
      </div>

      {editingId && (
        <BranchForm
          tenantId={tenantId}
          branch={editingBranch}
          coordinators={coordinators}
          onDone={() => setEditingId(null)}
        />
      )}

      <ul className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
        {branches.map((branch) => (
          <li key={branch.id} className="flex items-center justify-between py-3">
            <div>
              <p className="font-medium">{branch.name}</p>
              <p className="text-sm text-slate-500">
                {branch.slug} · {branch.isPublished ? 'Published' : 'Draft'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingId(branch.id)}
              className="text-sm text-blue-900 hover:underline dark:text-blue-300"
            >
              Edit
            </button>
          </li>
        ))}
        {branches.length === 0 && <p className="py-3 text-sm text-slate-400">No branches yet.</p>}
      </ul>
    </div>
  )
}
