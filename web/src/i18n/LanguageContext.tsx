import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { SUPPORTED_LANGUAGES, TRANSLATIONS, type Lang, type TranslationKey } from './translations'

interface LanguageContextValue {
  lang: Lang
  setLang: (next: Lang) => void
  t: (key: TranslationKey, vars?: Record<string, string>) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export function useTranslation() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useTranslation must be used within a LanguageProvider')
  return ctx
}

function storageKey(tenantSlug: string) {
  return `campus-compass:lang:${tenantSlug}`
}

function isSupported(value: string | null): value is Lang {
  return value != null && SUPPORTED_LANGUAGES.some((l) => l.id === value)
}

interface LanguageProviderProps {
  tenantSlug: string
  defaultLang: Lang
  children: ReactNode
}

/**
 * Scoped to tenant-facing routes, mirroring ThemeProvider's scoping. A visitor's language choice
 * is a per-session override (localStorage, keyed by tenant slug) on top of the tenant's configured
 * default — it never changes what the tenant's own coordinators see in the dashboard.
 */
export function LanguageProvider({ tenantSlug, defaultLang, children }: LanguageProviderProps) {
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof window === 'undefined') return defaultLang
    const stored = window.localStorage.getItem(storageKey(tenantSlug))
    return isSupported(stored) ? stored : defaultLang
  })

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang: (next) => {
        setLangState(next)
        window.localStorage.setItem(storageKey(tenantSlug), next)
      },
      t: (key, vars) => {
        let str = TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key
        if (vars) {
          for (const [k, v] of Object.entries(vars)) str = str.replaceAll(`{{${k}}}`, v)
        }
        return str
      },
    }),
    [lang, tenantSlug],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
