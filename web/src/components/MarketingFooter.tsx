import { Link } from 'react-router'
import { Logo } from './Logo'

export function MarketingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-6 py-10 text-center sm:flex-row sm:justify-between sm:text-left">
        <Link to="/" aria-label="Campus Compass home">
          <Logo size={28} withWordmark />
        </Link>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          &copy; {new Date().getFullYear()} Campus Compass. Helping people find their way home.
        </p>
      </div>
    </footer>
  )
}
