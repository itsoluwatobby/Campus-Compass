import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { Logo } from '../components/Logo'
import { buttonVariants } from '../components/ui/buttonVariants'
import { Card } from '../components/ui/Card'
import { useAuth } from './AuthContext'

function AuthActionShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 bg-linear-to-b from-brand-50 via-white to-white px-6 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
      <a href="/">
        <Logo size={32} withWordmark />
      </a>
      <Card className="w-full max-w-sm">{children}</Card>
    </main>
  )
}

export function AuthActionPage() {
  const { completeMagicLinkSignIn, user } = useAuth()
  const [status, setStatus] = useState<'working' | 'needsEmail' | 'error'>('working')
  const [emailInput, setEmailInput] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    completeMagicLinkSignIn()
      .then((claimed) => {
        if (!claimed) setStatus('error')
      })
      .catch((err) => {
        if (err instanceof Error && err.message.includes('Enter the email')) {
          setStatus('needsEmail')
        } else {
          setError(err instanceof Error ? err.message : 'Sign-in failed.')
          setStatus('error')
        }
      })
  }, [completeMagicLinkSignIn])

  if (user) return <Navigate to="/dashboard" replace />

  if (status === 'needsEmail') {
    return (
      <AuthActionShell>
        <div className="flex flex-col gap-4 text-center">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Confirm your email</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            For your security, confirm the email you requested the sign-in link with.
          </p>
          <input
            type="email"
            autoFocus
            placeholder="you@yourorg.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            className="rounded-full border border-slate-300 bg-white px-4 py-2.5 text-center text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="button"
            onClick={() => completeMagicLinkSignIn(emailInput).catch((err) => setError(err.message))}
            className={buttonVariants('primary', 'md', 'w-full')}
          >
            Confirm
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </AuthActionShell>
    )
  }

  if (status === 'error') {
    return (
      <AuthActionShell>
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Link expired or invalid</h1>
          <p className="text-sm text-red-600">{error ?? 'This sign-in link is invalid or expired.'}</p>
          <a href="/login" className={buttonVariants('outline', 'sm')}>
            Back to sign in
          </a>
        </div>
      </AuthActionShell>
    )
  }

  return (
    <AuthActionShell>
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Signing you in…</p>
      </div>
    </AuthActionShell>
  )
}
