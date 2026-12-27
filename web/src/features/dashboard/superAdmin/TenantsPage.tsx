import { collection, onSnapshot, orderBy, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { tenantsCreate, tenantsSetBlocked, tenantsSetVisibility } from '../../../firebase/callables'
import { db } from '../../../firebase/client'

interface Tenant {
  id: string
  slug: string
  name: string
  status: 'active' | 'blocked'
  visibility: 'public' | 'hidden'
}

export function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [newSlug, setNewSlug] = useState('')
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const q = query(collection(db, 'tenants'), orderBy('name'))
    return onSnapshot(q, (snap) => {
      setTenants(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tenant, 'id'>) })))
    })
  }, [])

  async function toggleBlocked(tenant: Tenant) {
    setBusyId(tenant.id)
    setError(null)
    try {
      await tenantsSetBlocked({
        tenantId: tenant.id,
        status: tenant.status === 'active' ? 'blocked' : 'active',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update tenant status.')
    } finally {
      setBusyId(null)
    }
  }

  async function toggleVisibility(tenant: Tenant) {
    setBusyId(tenant.id)
    setError(null)
    try {
      await tenantsSetVisibility({
        tenantId: tenant.id,
        visibility: tenant.visibility === 'public' ? 'hidden' : 'public',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update tenant visibility.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    setError(null)
    try {
      await tenantsCreate({ slug: newSlug, name: newName })
      setNewSlug('')
      setNewName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create tenant.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Tenants</h1>

      <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Slug
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <button
          type="submit"
          disabled={creating}
          className="rounded-md bg-blue-900 px-4 py-1.5 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {creating ? 'Creating…' : 'Create tenant'}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <table className="w-full text-left text-sm">
        <thead className="text-slate-500">
          <tr>
            <th className="py-2">Name</th>
            <th>Slug</th>
            <th>Status</th>
            <th>Visibility</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {tenants.map((tenant) => (
            <tr key={tenant.id} className="border-t border-slate-200 dark:border-slate-800">
              <td className="py-2">{tenant.name}</td>
              <td>{tenant.slug}</td>
              <td>{tenant.status}</td>
              <td>{tenant.visibility}</td>
              <td className="flex gap-3 py-2">
                <button
                  type="button"
                  disabled={busyId === tenant.id}
                  onClick={() => toggleBlocked(tenant)}
                  className="text-blue-900 hover:underline disabled:opacity-50 dark:text-blue-300"
                >
                  {tenant.status === 'active' ? 'Block' : 'Unblock'}
                </button>
                <button
                  type="button"
                  disabled={busyId === tenant.id}
                  onClick={() => toggleVisibility(tenant)}
                  className="text-blue-900 hover:underline disabled:opacity-50 dark:text-blue-300"
                >
                  {tenant.visibility === 'public' ? 'Hide' : 'Publish'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
