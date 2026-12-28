import { collection, deleteDoc, doc, onSnapshot, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { IconX } from '../../../components/icons'
import { db } from '../../../firebase/client'
import type { LocationReview } from './types'

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`${rating} out of 5 stars`} className="text-amber-500">
      {'★'.repeat(rating)}
      <span className="text-slate-300 dark:text-slate-600">{'★'.repeat(5 - rating)}</span>
    </span>
  )
}

export function ReviewsModeration({ tenantId, branchId, locationId }: { tenantId: string; branchId: string; locationId: string }) {
  const [reviews, setReviews] = useState<LocationReview[]>([])

  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'reviews')),
      (snap) => {
        setReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LocationReview, 'id'>) })))
      },
    )
  }, [tenantId, branchId, locationId])

  async function remove(reviewId: string) {
    await deleteDoc(doc(db, 'tenants', tenantId, 'branches', branchId, 'locations', locationId, 'reviews', reviewId))
  }

  if (reviews.length === 0) return null

  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <legend className="px-1 text-sm font-medium text-slate-700 dark:text-slate-200">
        Visitor reviews ({reviews.length}, avg {average.toFixed(1)})
      </legend>
      <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
        {reviews.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-2 py-2 text-sm">
            <div className="min-w-0">
              <Stars rating={r.rating} />
              {r.comment && <p className="mt-0.5 text-slate-600 dark:text-slate-300">{r.comment}</p>}
            </div>
            <button
              type="button"
              onClick={() => remove(r.id)}
              aria-label="Remove review"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <IconX className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
