import { collection, doc, getDoc, getDocs, onSnapshot, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconFileText } from '../../../components/icons'
import { onSnapshotInChunks } from '../../../firebase/chunkedIn'
import { db } from '../../../firebase/client'
import { BlogForm } from './BlogForm'
import type { Blog } from './blogTypes'

interface TenantSummary {
  slug: string
  name: string
  visibility: 'public' | 'hidden'
  status: 'active' | 'blocked'
}

interface BranchOption {
  id: string
  name: string
}

export function BlogsPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const isGlobalCoordinator = claims.role === 'globalCoordinator'

  const [blogs, setBlogs] = useState<Blog[]>([])
  const [tenant, setTenant] = useState<TenantSummary | null>(null)
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)

  useEffect(() => {
    getDoc(doc(db, 'tenants', tenantId)).then((snap) => {
      const data = snap.data()
      if (data) setTenant({ slug: data.slug, name: data.name, visibility: data.visibility, status: data.status })
    })
    getDocs(collection(db, 'tenants', tenantId, 'branches')).then((snap) => {
      setBranches(snap.docs.map((d) => ({ id: d.id, name: d.data().name as string })))
    })
  }, [tenantId])

  useEffect(() => {
    if (!isGlobalCoordinator && claims.branchIds.length === 0) {
      setBlogs([])
      return
    }

    const blogsRef = collection(db, 'tenants', tenantId, 'blogs')

    if (isGlobalCoordinator) {
      return onSnapshot(query(blogsRef), (snap) => {
        setBlogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Blog, 'id'>) })))
      })
    }

    // 'in' queries cap at 10 values — a coordinator assigned to an 11th branch would otherwise
    // silently lose visibility into that branch's posts with no error.
    return onSnapshotInChunks(blogsRef, 'branchId', claims.branchIds, (docs) => {
      setBlogs(docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Blog, 'id'>) })))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isGlobalCoordinator, claims.branchIds.join(',')])

  const editingBlog = editingId && editingId !== 'new' ? blogs.find((b) => b.id === editingId) : undefined
  const availableBranches = isGlobalCoordinator ? branches : branches.filter((b) => claims.branchIds.includes(b.id))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Blogs</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Announcements, sermons, and newsletters.</p>
        </div>
        <button type="button" onClick={() => setEditingId('new')} className={buttonVariants('primary', 'sm')}>
          New post
        </button>
      </div>

      {editingId && tenant && (
        <BlogForm
          tenantId={tenantId}
          tenant={tenant}
          blog={editingBlog}
          branches={availableBranches}
          canPickTenantWide={isGlobalCoordinator}
          callerBranchIds={claims.branchIds}
          onDone={() => setEditingId(null)}
        />
      )}

      {blogs.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconFileText className="h-8 w-8" />
          No posts yet.
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {blogs.map((blog) => (
            <Card key={blog.id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900 dark:text-white">{blog.title}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  /{blog.slug} ·{' '}
                  <span
                    className={blog.status === 'published' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}
                  >
                    {blog.status}
                  </span>{' '}
                  · {blog.branchId ? (branches.find((b) => b.id === blog.branchId)?.name ?? 'branch') : 'tenant-wide'}
                </p>
              </div>
              <button type="button" onClick={() => setEditingId(blog.id)} className={buttonVariants('outline', 'sm')}>
                Edit
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
