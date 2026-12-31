import { collection, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { RichTextEditor } from '../../../components/ui/RichTextEditor'
import { db } from '../../../firebase/client'
import type { Blog } from './blogTypes'
import type { LocationOption } from './useLocationOptions'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface TenantSummary {
  slug: string
  name: string
  visibility: 'public' | 'hidden'
  status: 'active' | 'blocked'
}

interface BlogFormProps {
  tenantId: string
  tenant: TenantSummary
  blog?: Blog
  locations: LocationOption[]
  canPickTenantWide: boolean
  /** Needed to scope the dupe-slug guard query so it stays provable for a location coordinator. */
  callerLocationIds: string[]
  onDone: () => void
}

export function BlogForm({ tenantId, tenant, blog, locations, canPickTenantWide, callerLocationIds, onDone }: BlogFormProps) {
  const [title, setTitle] = useState(blog?.title ?? '')
  const [slug, setSlug] = useState(blog?.slug ?? '')
  const [coverImageUrl, setCoverImageUrl] = useState(blog?.coverImageUrl ?? '')
  const [body, setBody] = useState(blog?.body ?? '')
  const [category, setCategory] = useState<Blog['category']>(blog?.category ?? 'announcement')
  const [locationId, setLocationId] = useState<string>(blog?.locationId ?? (canPickTenantWide ? '' : (locations[0]?.id ?? '')))
  const [status, setStatus] = useState<Blog['status']>(blog?.status ?? 'draft')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Enter a title.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      // Best-effort, not rule-enforced — see the matching comment in LocationForm.tsx. Unlike
      // locations, a location coordinator CAN create new blogs, so this can't just be skipped for
      // them — but a plain slug-only query isn't provable under their (resource.data-dependent)
      // read rule, so their check is scoped to their own locationIds' posts via the same `in`
      // filter their dashboard listing already uses (confirmed safe to combine with an equality
      // filter).
      const blogsRef = collection(db, 'tenants', tenantId, 'blogs')
      const dupeQuery = canPickTenantWide
        ? query(blogsRef, where('slug', '==', slug))
        : query(blogsRef, where('locationId', 'in', callerLocationIds.slice(0, 10)), where('slug', '==', slug))
      const dupes = await getDocs(dupeQuery)
      if (dupes.docs.some((d) => d.id !== blog?.id)) {
        setError(`Slug "${slug}" is already used by another post in this tenant.`)
        setSaving(false)
        return
      }

      const ref = blog ? doc(db, 'tenants', tenantId, 'blogs', blog.id) : doc(collection(db, 'tenants', tenantId, 'blogs'))
      await setDoc(
        ref,
        {
          slug,
          tenantId,
          locationId: locationId || null,
          tenantVisibility: tenant.visibility,
          tenantStatus: tenant.status,
          title: title.trim(),
          coverImageUrl: coverImageUrl || null,
          body,
          category,
          status,
          publishedAt: status === 'published' ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
          ...(blog ? {} : { createdAt: serverTimestamp() }),
        },
        { merge: true },
      )
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save post.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card as="form" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{blog ? 'Edit post' : 'New post'}</h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Title
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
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
        <input
          value={coverImageUrl}
          onChange={(e) => setCoverImageUrl(e.target.value)}
          placeholder="https://…"
          className={inputClass}
        />
      </label>

      <div className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
        Body
        <RichTextEditor value={body} onChange={setBody} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as Blog['category'])} className={inputClass}>
            <option value="announcement">Announcement</option>
            <option value="sermon">Sermon</option>
            <option value="newsletter">Newsletter</option>
            <option value="other">Other</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Scope
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            disabled={!canPickTenantWide && locations.length <= 1}
            className={inputClass}
          >
            {canPickTenantWide && <option value="">Tenant-wide</option>}
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.branchName})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as Blog['status'])} className={inputClass}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </label>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={saving} className={buttonVariants('primary', 'md')}>
          {saving ? 'Saving…' : 'Save post'}
        </button>
        <button type="button" onClick={onDone} className={buttonVariants('ghost', 'md')}>
          Cancel
        </button>
      </div>
    </Card>
  )
}
