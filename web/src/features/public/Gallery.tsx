import { useState } from 'react'
import { IconX } from '../../components/icons'
import { useTranslation } from '../../i18n/LanguageContext'

export function Gallery({ urls, alt }: { urls: string[]; alt: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const { t } = useTranslation()

  if (urls.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{t('photos')}</h2>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {urls.map((url, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpenIndex(i)}
            className="h-28 w-40 shrink-0 overflow-hidden rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2"
            style={{ outlineColor: 'var(--color-primary)' }}
          >
            <img src={url} alt={`${alt} photo ${i + 1}`} className="h-full w-full object-cover transition-transform hover:scale-105" />
          </button>
        ))}
      </div>

      {openIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6"
          onClick={() => setOpenIndex(null)}
        >
          <button
            type="button"
            onClick={() => setOpenIndex(null)}
            aria-label="Close"
            className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <IconX className="h-5 w-5" />
          </button>
          <img
            src={urls[openIndex]}
            alt={`${alt} photo ${openIndex + 1}`}
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </section>
  )
}
