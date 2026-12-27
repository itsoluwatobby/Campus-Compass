import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from './AuthContext'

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
      <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-4 px-6">
        <p>Confirm the email you requested the link with:</p>
        <input
          type="email"
          value={emailInput}
          onChange={(e) => setEmailInput(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
        />
        <button
          type="button"
          onClick={() => completeMagicLinkSignIn(emailInput).catch((err) => setError(err.message))}
          className="rounded-md bg-blue-900 px-4 py-2 font-medium text-white hover:bg-blue-800"
        >
          Confirm
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-4 px-6 text-center">
        <p className="text-red-600">{error ?? 'This sign-in link is invalid or expired.'}</p>
      </main>
    )
  }

  return (
    <main className="flex min-h-svh items-center justify-center">
      <p className="text-slate-500">Signing you in…</p>
    </main>
  )
}
