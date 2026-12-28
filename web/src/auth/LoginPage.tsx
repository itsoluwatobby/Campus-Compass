import { useState } from 'react'
import { Navigate } from 'react-router'
import { Logo } from '../components/Logo'
import { buttonVariants } from '../components/ui/buttonVariants'
import { IconCheckCircle, IconGoogle, IconMail, IconUsers } from '../components/icons'
import { useAuth } from './AuthContext'

const PERKS = [
  'Manage your campuses, blogs, and coordinators in one place',
  'See how many people are finding and visiting each campus',
  'Reply to visitor messages without leaving the dashboard',
]

export function LoginPage() {
  const { user, signInWithGoogle, sendMagicLink } = useAuth()
  const [email, setEmail] = useState('')
  const [linkSent, setLinkSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [googleBusy, setGoogleBusy] = useState(false)

  // signInWithGoogle() resolves once the popup closes, but the resulting auth-state change (and
  // the invitesClaim()/token-refresh work AuthContext does off the back of it) happens
  // asynchronously via onAuthStateChanged — this component has to react to `user` becoming
  // non-null itself, not assume the sign-in call "returning" means anything navigation-wise.
  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  async function handleGoogle() {
    setGoogleBusy(true)
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in with Google.')
    } finally {
      setGoogleBusy(false)
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setError(null)
    try {
      await sendMagicLink(email)
      setLinkSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the sign-in link.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-brand-700 via-brand-600 to-accent-500 p-12 text-white lg:flex">
        <div aria-hidden="true" className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-black/10 blur-3xl" />

        <a href="/" className="relative">
          <Logo size={36} />
        </a>

        <div className="relative flex flex-col gap-6">
          <h2 className="text-3xl font-bold leading-tight">
            Run your organization's campus directory from one dashboard.
          </h2>
          <ul className="flex flex-col gap-3">
            {PERKS.map((perk) => (
              <li key={perk} className="flex items-start gap-3 text-brand-50">
                <IconCheckCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{perk}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-brand-100">For Super Admins, Global Coordinators &amp; Location Coordinators.</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-16 dark:bg-slate-950">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
            <a href="/" className="lg:hidden">
              <Logo size={32} withWordmark />
            </a>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Coordinator sign in</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Welcome back — pick a way to continue.</p>
          </div>

          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleBusy}
              className={buttonVariants('outline', 'lg', 'w-full bg-white dark:bg-slate-900')}
            >
              <IconGoogle className="h-5 w-5" />
              {googleBusy ? 'Opening Google…' : 'Continue with Google'}
            </button>

            <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              or with email
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            {linkSent ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 p-5 text-center dark:border-brand-800 dark:bg-brand-900/30">
                <IconCheckCircle className="h-8 w-8 text-brand-600 dark:text-brand-300" />
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  Check <strong>{email}</strong> for a sign-in link.
                </p>
              </div>
            ) : (
              <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
                <label className="relative block">
                  <span className="sr-only">Email address</span>
                  <IconMail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="you@yourorg.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-full border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <button type="submit" disabled={sending} className={buttonVariants('primary', 'lg', 'w-full')}>
                  {sending ? 'Sending…' : 'Send magic link'}
                </button>
              </form>
            )}

            {error && <p className="text-center text-sm text-red-600">{error}</p>}
          </div>

          <p className="mt-10 flex items-center justify-center gap-2 text-center text-xs text-slate-400">
            <IconUsers className="h-4 w-4" /> Not a coordinator? Head back to the{' '}
            <a href="/" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
              public directory
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  )
}
