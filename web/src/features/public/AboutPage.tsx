import { Link } from 'react-router'
import { MarketingFooter } from '../../components/MarketingFooter'
import { MarketingHeader } from '../../components/MarketingHeader'
import { buttonVariants } from '../../components/ui/buttonVariants'
import { IconArrowRight, IconBuilding, IconMapPin, IconMessageCircle } from '../../components/icons'
import { useDocumentMeta } from '../../lib/useDocumentMeta'

const VALUES = [
  {
    icon: IconMapPin,
    title: 'Find the right place, fast',
    body: 'A directory built around one question: which of this organization\'s campuses is actually closest to me, right now?',
  },
  {
    icon: IconBuilding,
    title: 'Built for organizations with many locations',
    body: 'Churches, schools, and networks with several branches get one directory their visitors can actually search, instead of a static list.',
  },
  {
    icon: IconMessageCircle,
    title: 'A real contact, not a form into a void',
    body: 'Every campus lists a coordinator visitors can reach by email, phone, or WhatsApp before they travel there.',
  },
]

export function AboutPage() {
  useDocumentMeta({
    title: 'About — Campus Compass',
    description: 'Why Campus Compass exists and how it helps visitors find the nearest campus of an organization.',
  })

  return (
    <div className="flex min-h-svh flex-col bg-white dark:bg-slate-950">
      <MarketingHeader />

      <section className="relative overflow-hidden bg-linear-to-b from-brand-50 via-white to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-6 pb-16 pt-16 text-center sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-4 py-1.5 text-sm font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300">
            <IconBuilding className="h-4 w-4" /> About Campus Compass
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            One directory for every campus, everywhere.
          </h1>
          <p className="max-w-xl text-balance text-lg text-slate-600 dark:text-slate-400">
            Organizations with multiple locations rarely have a good way for visitors to find the nearest one.
            Campus Compass is a public directory that fixes that — search, compare distances, and reach the right
            person, without creating an account.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
        <div className="grid gap-8 sm:grid-cols-3">
          {VALUES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex flex-col items-center gap-3 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/20">
                <Icon className="h-6 w-6" />
              </div>
              <h2 className="font-semibold text-slate-900 dark:text-white">{title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">{body}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col items-center gap-4 rounded-3xl border border-slate-200 bg-slate-50 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Run an organization with multiple campuses?</h2>
          <p className="max-w-xl text-slate-600 dark:text-slate-400">
            Get listed on Campus Compass so visitors can find and reach every one of your locations.
          </p>
          <Link to="/get-listed" className={buttonVariants('primary', 'lg')}>
            List your organization
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <MarketingFooter />
    </div>
  )
}
