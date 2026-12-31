import { Link } from 'react-router'
import { Logo } from './Logo'
import { buttonVariants } from './ui/buttonVariants'

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link to="/" aria-label="Campus Compass home">
          <Logo size={32} withWordmark />
        </Link>
        <Link to="/login" className={buttonVariants('outline', 'sm')}>
          Coordinator sign in
        </Link>
      </div>
    </header>
  )
}
