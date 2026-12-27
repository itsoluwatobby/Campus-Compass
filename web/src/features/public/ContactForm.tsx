import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { useState } from 'react'
import { IconCheckCircle, IconMessageCircle } from '../../components/icons'
import { db } from '../../firebase/client'

const inputClass =
  'rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800'

interface ContactFormProps {
  tenantId: string
  branchId: string | null
}

export function ContactForm({ tenantId, branchId }: ContactFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setError(null)
    try {
      await setDoc(doc(collection(db, 'tenants', tenantId, 'contactMessages')), {
        branchId,
        name,
        email,
        phone,
        message,
        status: 'new',
        createdAt: serverTimestamp(),
      })
      setSent(true)
      setName('')
      setEmail('')
      setPhone('')
      setMessage('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your message.')
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <section className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200/80 p-8 text-center dark:border-slate-800">
        <IconCheckCircle className="h-8 w-8" style={{ color: 'var(--color-primary)' }} />
        <p className="font-medium">Thanks — your message has been sent.</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">We'll get back to you soon.</p>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 p-6 dark:border-slate-800">
      <div className="flex items-center gap-2">
        <IconMessageCircle className="h-5 w-5" style={{ color: 'var(--color-primary)' }} />
        <h2 className="text-lg font-bold">Contact us</h2>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">Your name</span>
            <input required placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">Your email</span>
            <input
              required
              type="email"
              placeholder="Your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="sr-only">Phone (optional)</span>
          <input placeholder="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="sr-only">How can we help?</span>
          <textarea
            required
            rows={4}
            placeholder="How can we help?"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={inputClass}
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={sending}
          className="self-start rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5 disabled:opacity-50"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          {sending ? 'Sending…' : 'Send message'}
        </button>
      </form>
    </section>
  )
}
