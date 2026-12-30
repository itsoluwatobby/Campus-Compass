import { Link } from 'react-router'
import { Logo } from './Logo'

const LINK_GROUPS: { heading: string; links: { label: string; to: string }[] }[] = [
  {
    heading: 'Explore',
    links: [
      { label: 'Browse organizations', to: '/#directory' },
      { label: 'How it works', to: '/#how-it-works' },
      { label: 'FAQ', to: '/#faq' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About us', to: '/about' },
      { label: 'Terms & Conditions', to: '/terms' },
    ],
  },
  {
    heading: 'For organizations',
    links: [
      { label: 'List your organization', to: '/get-listed' },
      { label: 'Coordinator sign in', to: '/login' },
    ],
  },
]

function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  const className = 'text-slate-300 transition-colors hover:text-white'
  return to.startsWith('/#') ? (
    <a href={to} className={className}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className}>
      {children}
    </Link>
  )
}

export function MarketingFooter() {
  return (
    <footer className="bg-slate-900">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col gap-10 min-[580px]:flex-row min-[580px]:items-start min-[580px]:justify-between">
          <div className="flex max-w-xs flex-col gap-3">
            <Link to="/" aria-label="Campus Compass home" className="flex items-center gap-2">
              <Logo size={26} />
              <span className="text-lg font-bold tracking-tight text-white">Campus Compass</span>
            </Link>
            <p className="text-sm text-slate-400">
              A directory for organizations and their campuses — search, find the nearest one, and reach the right
              contact, no account required.
            </p>
          </div>

          <div className="flex flex-col gap-6 min-[580px]:flex-row min-[580px]:gap-12">
            {LINK_GROUPS.map(({ heading, links }) => (
              <div key={heading}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{heading}</p>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-sm min-[580px]:flex-col min-[580px]:gap-1.5">
                  {links.map(({ label, to }) => (
                    <FooterLink key={to} to={to}>
                      {label}
                    </FooterLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-10 border-t border-slate-800 pt-6 text-sm text-slate-500">
          &copy; {new Date().getFullYear()} Campus Compass. Helping people find their way home.
        </p>
      </div>
    </footer>
  )
}
