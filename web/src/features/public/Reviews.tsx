import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { auth, db } from '../../firebase/client'
import { useTranslation } from '../../i18n/LanguageContext'
import { getLocationReviews, type LocationReview } from './queries'

const inputClass =
  'rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none tenant-dark:border-slate-700 tenant-dark:bg-slate-800 tenant-dark:text-white'

function StarPicker({ value, onChange, readOnly }: { value: number; onChange?: (next: number) => void; readOnly?: boolean }) {
  return (
    <div className="flex gap-0.5" role={readOnly ? undefined : 'radiogroup'} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={readOnly}
          onClick={() => onChange?.(n)}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          aria-pressed={value === n}
          className={`text-xl leading-none ${readOnly ? 'cursor-default' : 'cursor-pointer'} ${
            n <= value ? 'text-amber-500' : 'text-slate-300 tenant-dark:text-slate-600'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  )
}

interface ReviewsProps {
  tenantId: string
  branchId: string
  locationId: string
  locationName: string
  tenantVisibility: 'public' | 'hidden'
  tenantStatus: 'active' | 'blocked'
}

export function Reviews({ tenantId, branchId, locationId, locationName, tenantVisibility, tenantStatus }: ReviewsProps) {
  const { ensureAnonymousSignIn } = useAuth()
  const { t } = useTranslation()
  const [reviews, setReviews] = useState<LocationReview[]>([])
  const [myReview, setMyReview] = useState<LocationReview | null>(null)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function refresh() {
    const all = await getLocationReviews(tenantId, branchId, locationId)
    setReviews(all)
    const mine = auth.currentUser ? all.find((r) => r.id === auth.currentUser!.uid) : undefined
    if (mine) {
      setMyReview(mine)
      setRating(mine.rating)
      setComment(mine.comment ?? '')
    }
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, branchId, locationId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rating < 1) {
      setError(t('pickStarRatingFirst'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const user = await ensureAnonymousSignIn()
      await setDoc(
        doc(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'reviews', user.uid),
        myReview
          ? { rating, comment: comment.trim() || null }
          : {
              tenantId,
              locationId,
              tenantVisibility,
              tenantStatus,
              rating,
              comment: comment.trim() || null,
              createdAt: serverTimestamp(),
            },
        { merge: true },
      )
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit your review.')
    } finally {
      setSubmitting(false)
    }
  }

  const others = reviews.filter((r) => r.id !== myReview?.id)
  const average = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <h2 className="text-xl font-bold">{t('reviews')}</h2>
        {average !== null && (
          <span className="flex items-center gap-1 text-sm text-slate-500 tenant-dark:text-slate-400">
            <StarPicker value={Math.round(average)} readOnly />
            {average.toFixed(1)} ({reviews.length})
          </span>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 p-5 tenant-dark:border-slate-800"
      >
        <p className="text-sm font-medium">{myReview ? t('updateYourReview') : t('rateYourVisit', { name: locationName })}</p>
        <StarPicker value={rating} onChange={setRating} />
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          placeholder={t('shareExperience')}
          className={inputClass}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="self-start rounded-full px-5 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          {submitting ? t('submitting') : myReview ? t('updateReview') : t('submitReview')}
        </button>
      </form>

      {others.length > 0 && (
        <ul className="flex flex-col gap-3">
          {others.map((r) => (
            <li key={r.id} className="rounded-2xl border border-slate-200/80 p-4 tenant-dark:border-slate-800">
              <StarPicker value={r.rating} readOnly />
              {r.comment && <p className="mt-1 text-sm text-slate-600 tenant-dark:text-slate-300">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
