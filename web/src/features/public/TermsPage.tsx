import { MarketingFooter } from '../../components/MarketingFooter'
import { MarketingHeader } from '../../components/MarketingHeader'
import { useDocumentMeta } from '../../lib/useDocumentMeta'

const SECTIONS = [
  {
    title: '1. What Campus Compass is',
    body: 'Campus Compass is a public directory that lists organizations and their campuses, helps visitors find the nearest one, and connects them with a listed contact. We are not affiliated with the organizations listed and are not party to any interaction you have with them.',
  },
  {
    title: '2. Using the directory',
    body: 'Searching, browsing, and getting directions are free and do not require an account. Location is used only in your browser to calculate distance for that search and is not stored on our servers.',
  },
  {
    title: '3. Listed organizations',
    body: 'Organizations submit their own information and are responsible for keeping it accurate. Campus Compass does not verify addresses, opening hours, or capacity status before they are published, and is not responsible for their accuracy.',
  },
  {
    title: '4. Coordinator accounts',
    body: 'Coordinator accounts are invite-only and scoped to the organization and locations they are granted access to. Coordinators are responsible for the content they publish and for keeping their account credentials secure.',
  },
  {
    title: '5. Acceptable use',
    body: 'Do not use Campus Compass to submit false organization information, to harvest contact details for unsolicited messaging, or to attempt to disrupt or gain unauthorized access to the platform.',
  },
  {
    title: '6. Changes',
    body: 'These terms may be updated from time to time. Continued use of Campus Compass after an update means you accept the revised terms.',
  },
]

export function TermsPage() {
  useDocumentMeta({
    title: 'Terms & Conditions — Campus Compass',
    description: 'The terms that govern use of the Campus Compass directory.',
  })

  return (
    <div className="flex min-h-svh flex-col bg-white dark:bg-slate-950">
      <MarketingHeader />

      <section className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">Terms &amp; Conditions</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Last updated 2026.</p>

        <div className="mt-10 flex flex-col gap-8">
          {SECTIONS.map(({ title, body }) => (
            <div key={title}>
              <h2 className="font-semibold text-slate-900 dark:text-white">{title}</h2>
              <p className="mt-2 text-slate-600 dark:text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <MarketingFooter />
    </div>
  )
}
