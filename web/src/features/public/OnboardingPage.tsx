import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MarketingFooter } from '../../components/MarketingFooter'
import { MarketingHeader } from '../../components/MarketingHeader'
import { buttonVariants } from '../../components/ui/buttonVariants'
import { Card } from '../../components/ui/Card'
import { IconBuilding, IconCheckCircle } from '../../components/icons'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { submitOnboardingRequest } from './onboarding'

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white resize-none'

const DRAFT_KEY = 'campus-compass:onboarding-draft'

interface Draft {
  organizationName: string
  email: string
  contactName: string
  phone: string
  message: string
}

function loadDraft(): Draft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

export function OnboardingPage() {
  useDocumentMeta({
    title: 'List your organization — Campus Compass',
    description: 'Request to list your organization and its campuses on Campus Compass.',
  })

  const [draft] = useState(loadDraft)
  const [organizationName, setOrganizationName] = useState(draft?.organizationName ?? '')
  const [email, setEmail] = useState(draft?.email ?? '')
  const [contactName, setContactName] = useState(draft?.contactName ?? '')
  const [phone, setPhone] = useState(draft?.phone ?? '')
  const [message, setMessage] = useState(draft?.message ?? '')
  // Deliberately NOT restored from the draft — re-accepting the terms each visit is the point.
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Long forms are easy to lose to an accidental tab close — autosaves to localStorage (never
  // the server) so reopening the page picks up where they left off. Skips writing while nothing's
  // been typed, so a visitor who never touches the form doesn't leave a stray empty draft behind.
  useEffect(() => {
    if (!organizationName && !email && !contactName && !phone && !message) return
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ organizationName, email, contactName, phone, message }))
  }, [organizationName, email, contactName, phone, message])

  // Trimmed, not just non-empty: a whitespace-only value satisfies the <input required>
  // constraint but would still fail firestore.rules' organizationName.size() > 0 check after the
  // server trims it, surfacing as an opaque permission error instead of a clear form message.
  const isFormValid = organizationName.trim().length > 0 && email.trim().length > 0 && agreedToTerms

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isFormValid) {
      setError('Enter your organization name and email, and accept the Terms & Conditions.')
      return
    }
    setSending(true)
    setError(null)
    try {
      await submitOnboardingRequest({ organizationName, email, contactName, phone, message })
      window.localStorage.removeItem(DRAFT_KEY)
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your request.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex min-h-svh flex-col bg-white dark:bg-slate-950">
      <MarketingHeader />

      <section className="mx-auto w-full max-w-xl flex-1 px-6 py-16">
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-4 py-1.5 text-sm font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300">
            <IconBuilding className="h-4 w-4" /> Get listed
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">List your organization</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Tell us about your organization and we'll follow up to set up your directory listing.
          </p>
        </div>

        {!sent && draft && (
          <p className="mb-4 text-center text-xs text-slate-400">We restored your unfinished draft from last time.</p>
        )}

        {sent ? (
          <Card className="flex flex-col items-center gap-2 py-12 text-center">
            <IconCheckCircle className="h-10 w-10 text-brand-600 dark:text-brand-400" />
            <p className="font-semibold text-slate-900 dark:text-white">Request received.</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">We'll be in touch at the email you provided.</p>
          </Card>
        ) : (
          <Card as="form" onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              Organization name
              <input
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              Contact email
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              Contact name
              <input value={contactName} onChange={(e) => setContactName(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              Phone (optional)
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              Anything else we should know? (optional)
              <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} />
            </label>

            <label className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                required
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-700"
              />
              <span>
                I agree to the{' '}
                <Link to="/terms" target="_blank" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
                  Terms &amp; Conditions
                </Link>
              </span>
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button type="submit" disabled={sending || !isFormValid} className={buttonVariants('primary', 'lg', 'w-full')}>
              {sending ? 'Submitting…' : 'Submit request'}
            </button>
          </Card>
        )}
      </section>

      <MarketingFooter />
    </div>
  )
}
