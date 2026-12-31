import { Link } from 'react-router'
import { IconArrowRight } from '../../components/icons'
import { useTranslation } from '../../i18n/LanguageContext'
import type { PublicBlog, Tenant } from './queries'

export function BlogListSection({ tenant, blogs }: { tenant: Tenant; blogs: PublicBlog[] }) {
  const { t } = useTranslation()
  if (blogs.length === 0) return null

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">{t('latestPosts')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {blogs.map((blog) => (
          <Link
            key={blog.id}
            to={`/t/${tenant.slug}/blog/${blog.slug}`}
            className="group flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/3 transition-all hover:-translate-y-0.5 hover:shadow-lg tenant-dark:border-slate-800 tenant-dark:bg-slate-900"
          >
            {blog.coverImageUrl && <img src={blog.coverImageUrl} alt="" className="h-28 w-full rounded-xl object-cover" />}
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-primary)' }}>
              {blog.category}
            </p>
            <p className="font-semibold">{blog.title}</p>
            <span className="mt-auto inline-flex items-center gap-1 text-sm text-slate-400 group-hover:text-slate-600 tenant-dark:group-hover:text-slate-300">
              {t('readMore')} <IconArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
