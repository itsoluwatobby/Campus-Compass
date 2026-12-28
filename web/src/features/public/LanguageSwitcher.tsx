import { useTranslation } from '../../i18n/LanguageContext'
import { SUPPORTED_LANGUAGES } from '../../i18n/translations'

/**
 * Deliberately NOT a native <select>: a visitor's language choice here is independent of their
 * OS's light/dark preference (see ModeToggle/tenant-dark), but a native <select>'s popup list is
 * rendered by the browser/OS and always follows the OS's actual color scheme — so its text and
 * background could never be made to track our in-app toggle, producing unreadable options
 * whenever the two disagree. Plain buttons stay fully themeable since we own every pixel.
 */
export function LanguageSwitcher() {
  const { lang, setLang, t } = useTranslation()

  return (
    <div
      role="group"
      aria-label={t('language')}
      className="flex items-center gap-0.5 rounded-full border border-slate-300/50 p-0.5 tenant-dark:border-slate-700"
    >
      {SUPPORTED_LANGUAGES.map((l) => (
        <button
          key={l.id}
          type="button"
          onClick={() => setLang(l.id)}
          aria-pressed={lang === l.id}
          aria-label={l.label}
          className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase transition-colors ${
            lang === l.id
              ? 'text-white'
              : 'text-slate-600 hover:bg-slate-500/10 tenant-dark:text-slate-300'
          }`}
          style={lang === l.id ? { backgroundColor: 'var(--color-primary)' } : undefined}
        >
          {l.id}
        </button>
      ))}
    </div>
  )
}
