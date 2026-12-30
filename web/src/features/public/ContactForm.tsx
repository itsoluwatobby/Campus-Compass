import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { useState } from 'react'
import { IconCheckCircle, IconMessageCircle } from '../../components/icons'
import { db } from '../../firebase/client'
import { useTranslation } from '../../i18n/LanguageContext'

const inputClass =
  'rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none tenant-dark:border-slate-700 tenant-dark:bg-slate-800 tenant-dark:text-white'

interface ContactFormProps {
  tenantId: string
  locationId: string | null
}

export function ContactForm({ tenantId, locationId }: ContactFormProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Trimmed, not just non-empty: a whitespace-only value satisfies the <input required>
  // constraint but would still write a blank-looking message a coordinator can't act on.
  const isFormValid = name.trim().length > 0 && email.trim().length > 0 && message.trim().length > 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isFormValid) {
      setError(t('fillRequiredFields'))
      return
    }
    setSending(true)
    setError(null)
    try {
      await setDoc(doc(collection(db, 'tenants', tenantId, 'contactMessages')), {
        locationId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        message: message.trim(),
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
      <section className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200/80 p-8 text-center tenant-dark:border-slate-800">
        <IconCheckCircle className="h-8 w-8" style={{ color: 'var(--color-primary)' }} />
        <p className="font-medium">{t('messageSentThanks')}</p>
        <p className="text-sm text-slate-500 tenant-dark:text-slate-400">{t('wellGetBackSoon')}</p>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 p-6 tenant-dark:border-slate-800">
      <div className="flex items-center gap-2">
        <IconMessageCircle className="h-5 w-5" style={{ color: 'var(--color-primary)' }} />
        <h2 className="text-lg font-bold">{t('contactUs')}</h2>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">{t('yourName')}</span>
            <input required placeholder={t('yourName')} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="sr-only">{t('yourEmail')}</span>
            <input
              required
              type="email"
              placeholder={t('yourEmail')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="sr-only">{t('phoneOptional')}</span>
          <input placeholder={t('phoneOptional')} value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="sr-only">{t('howCanWeHelp')}</span>
          <textarea
            required
            rows={4}
            placeholder={t('howCanWeHelp')}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={inputClass}
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={sending || !isFormValid}
          className="self-start rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5 disabled:opacity-50"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          {sending ? t('sending') : t('sendMessage')}
        </button>
      </form>
    </section>
  )
}
