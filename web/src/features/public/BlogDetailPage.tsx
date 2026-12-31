import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import DOMPurify from 'dompurify'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, useOutletContext, useParams } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { auth, db } from '../../firebase/client'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { getBlogBySlug, type PublicBlog, type Tenant } from './queries'

const REACTION_TYPES = [
  { type: 'like', emoji: '👍', label: 'Like' },
  { type: 'love', emoji: '❤️', label: 'Love' },
  { type: 'pray', emoji: '🙏', label: 'Pray' },
] as const

export function BlogDetailPage() {
  const tenant = useOutletContext<Tenant>()
  const { blogSlug } = useParams<{ blogSlug: string }>()
  const { ensureAnonymousSignIn } = useAuth()

  const [blog, setBlog] = useState<PublicBlog | null | undefined>(undefined)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [myReaction, setMyReaction] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Body is now coordinator-authored HTML (from the dashboard's rich text editor) — strip tags
  // before it goes anywhere that expects plain text (meta description, structured data).
  const plainTextBody = blog ? DOMPurify.sanitize(blog.body, { ALLOWED_TAGS: [] }).trim() : undefined

  useDocumentMeta({
    title: blog ? `${blog.title} | ${tenant.name}` : `${tenant.name} | Campus Compass`,
    description: plainTextBody?.slice(0, 160),
    image: blog?.coverImageUrl,
    structuredData: blog
      ? {
          '@type': 'BlogPosting',
          headline: blog.title,
          url: window.location.href,
          ...(blog.coverImageUrl ? { image: blog.coverImageUrl } : {}),
          articleBody: plainTextBody,
          ...(blog.publishedAt ? { datePublished: new Date(blog.publishedAt.toMillis()).toISOString() } : {}),
          publisher: { '@type': 'Organization', name: tenant.name },
        }
      : undefined,
  })

  // Per-type count() queries, not a download of every reaction doc just to tally them — this is
  // the one collection in the app where that's safe regardless of filters (read is `if true`),
  // and it keeps a popular post's reaction bar cheap no matter how many reactions it has.
  const refreshCounts = useCallback(
    async (blogId: string) => {
      const reactionsRef = collection(db, 'tenants', tenant.id, 'blogs', blogId, 'reactions')
      const entries = await Promise.all(
        REACTION_TYPES.map(async ({ type }) => {
          const snap = await getCountFromServer(query(reactionsRef, where('type', '==', type)))
          return [type, snap.data().count] as const
        }),
      )
      setCounts(Object.fromEntries(entries))
    },
    [tenant.id],
  )

  useEffect(() => {
    if (!blogSlug) return
    // Guards against fast navigation between two posts: without `cancelled`, an earlier fetch
    // resolving after a later one would show post A's body/reaction count under post B's slug.
    let cancelled = false
    setMyReaction(null)
    getBlogBySlug(tenant.id, blogSlug).then((found) => {
      if (cancelled) return
      setBlog(found)
      if (!found) return
      refreshCounts(found.id)
      // Only check for an existing reaction if already signed in (anonymous or not) — never
      // force a fresh anonymous sign-in just to *view* a post, only to react to one.
      if (auth.currentUser) {
        getDoc(doc(db, 'tenants', tenant.id, 'blogs', found.id, 'reactions', auth.currentUser.uid)).then((snap) => {
          if (!cancelled && snap.exists()) setMyReaction(snap.data().type as string)
        })
      }
    })
    return () => {
      cancelled = true
    }
  }, [tenant.id, blogSlug, refreshCounts])

  async function react(type: string) {
    if (!blog || busy) return
    setBusy(true)
    try {
      const user = await ensureAnonymousSignIn()
      await setDoc(
        doc(db, 'tenants', tenant.id, 'blogs', blog.id, 'reactions', user.uid),
        { type, createdAt: serverTimestamp() },
        { merge: true },
      )
      setMyReaction(type)
      await refreshCounts(blog.id)
    } finally {
      setBusy(false)
    }
  }

  if (blog === undefined) {
    return <main className="p-10 text-center text-slate-400">Loading…</main>
  }
  if (!blog) {
    return <Navigate to={`/t/${tenant.slug}`} replace />
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      {blog.coverImageUrl ? (
        <img src={blog.coverImageUrl} alt="" role="presentation" className="h-56 w-full rounded-3xl object-cover shadow-sm" />
      ) : (
        <div
          className="h-3 w-16 rounded-full"
          style={{ backgroundColor: 'var(--color-primary)' }}
          aria-hidden="true"
        />
      )}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-primary)' }}>
          {blog.category}
        </p>
        <h1 className="text-3xl font-bold sm:text-4xl">{blog.title}</h1>
      </div>

      <div
        className="prose prose-slate max-w-none leading-relaxed tenant-dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(blog.body) }}
      />

      <div className="flex gap-3 border-t border-slate-200 pt-6 tenant-dark:border-slate-800">
        {REACTION_TYPES.map(({ type, emoji, label }) => (
          <button
            key={type}
            type="button"
            disabled={busy}
            onClick={() => react(type)}
            aria-pressed={myReaction === type}
            aria-label={`${label} (${counts[type] ?? 0})`}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 ${
              myReaction === type
                ? 'border-transparent text-white'
                : 'border-slate-200 hover:bg-slate-50 tenant-dark:border-slate-800 tenant-dark:hover:bg-slate-800'
            }`}
            style={myReaction === type ? { backgroundColor: 'var(--color-primary)' } : undefined}
          >
            <span aria-hidden="true">
              {emoji} {counts[type] ?? 0}
            </span>
          </button>
        ))}
      </div>
    </main>
  )
}
