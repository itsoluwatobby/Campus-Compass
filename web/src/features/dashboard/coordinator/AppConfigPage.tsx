import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { buttonVariants } from '../../../components/ui/buttonVariants'
import { tenantsUpdateSlug } from '../../../firebase/callables'
import { db } from '../../../firebase/client'
import { SUPPORTED_LANGUAGES, type Lang } from '../../../i18n/translations'
import { CURATED_FONTS } from '../../../theming/fonts'
import { CURATED_PALETTES } from '../../../theming/palettes'
import type { ThemeConfig } from '../../../theming/ThemeProvider'

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface FooterConfig {
  orgName: string
  address: string
  contactEmail: string
  contactPhone: string
  socials: { facebook?: string; instagram?: string; x?: string; youtube?: string }
  termsUrl: string
  privacyUrl: string
}

const DEFAULT_THEME: ThemeConfig = { paletteId: 'default', fontId: 'default', defaultMode: 'system', languageId: 'en' }
const DEFAULT_FOOTER: FooterConfig = {
  orgName: '',
  address: '',
  contactEmail: '',
  contactPhone: '',
  socials: {},
  termsUrl: '',
  privacyUrl: '',
}

export function AppConfigPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!

  const [theme, setTheme] = useState<ThemeConfig>(DEFAULT_THEME)
  const [footer, setFooter] = useState<FooterConfig>(DEFAULT_FOOTER)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [currentSlug, setCurrentSlug] = useState('')
  const [slugInput, setSlugInput] = useState('')
  const [slugSaving, setSlugSaving] = useState(false)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [slugSaved, setSlugSaved] = useState(false)

  useEffect(() => {
    getDoc(doc(db, 'tenants', tenantId)).then((snap) => {
      const data = snap.data()
      if (data) {
        setTheme({ ...DEFAULT_THEME, ...data.themeConfig })
        setFooter({ ...DEFAULT_FOOTER, ...data.footerConfig, socials: { ...data.footerConfig?.socials } })
        setCurrentSlug(data.slug)
        setSlugInput(data.slug)
      }
      setLoaded(true)
    })
  }, [tenantId])

  async function handleSlugSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSlugSaving(true)
    setSlugError(null)
    setSlugSaved(false)
    try {
      await tenantsUpdateSlug({ tenantId, slug: slugInput })
      setCurrentSlug(slugInput)
      setSlugSaved(true)
    } catch (err) {
      setSlugError(err instanceof Error ? err.message : 'Failed to update slug.')
    } finally {
      setSlugSaving(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      await updateDoc(doc(db, 'tenants', tenantId), {
        themeConfig: theme,
        footerConfig: footer,
        updatedAt: serverTimestamp(),
      })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.')
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) return <p className="text-slate-400">Loading…</p>

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">App configuration</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Theme, font, footer, and your public tenant slug.</p>
      </div>

      <Card as="form" onSubmit={handleSlugSubmit} className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Tenant slug</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your public URL is campuscompass.app/t/<strong>{currentSlug}</strong>. Changing it breaks any
          links or bookmarks already shared with this slug.
        </p>
        <div className="flex gap-2">
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slugInput}
            onChange={(e) => setSlugInput(e.target.value)}
            className={`flex-1 ${inputClass}`}
          />
          <button
            type="submit"
            disabled={slugSaving || slugInput === currentSlug}
            className={buttonVariants('outline', 'md')}
          >
            {slugSaving ? 'Saving…' : 'Update slug'}
          </button>
        </div>
        {slugError && <p className="text-sm text-red-600">{slugError}</p>}
        {slugSaved && <p className="text-sm text-emerald-600">Slug updated.</p>}
      </Card>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        <Card as="fieldset" className="flex flex-col gap-3">
          <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Theme</legend>

          <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            Palette
            <select value={theme.paletteId} onChange={(e) => setTheme({ ...theme, paletteId: e.target.value })} className={inputClass}>
              {Object.entries(CURATED_PALETTES).map(([id, p]) => (
                <option key={id} value={id}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom</option>
            </select>
          </label>

          {theme.paletteId === 'custom' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(['primary', 'secondary', 'accent'] as const).map((key) => (
                <label key={key} className="flex flex-col gap-1 text-sm capitalize text-slate-600 dark:text-slate-300">
                  {key}
                  <input
                    type="color"
                    value={theme.colors?.[key] ?? '#000000'}
                    onChange={(e) => setTheme({ ...theme, colors: { ...theme.colors, [key]: e.target.value } })}
                    className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700"
                  />
                </label>
              ))}
            </div>
          )}

          <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            Font
            <select value={theme.fontId} onChange={(e) => setTheme({ ...theme, fontId: e.target.value })} className={inputClass}>
              {Object.entries(CURATED_FONTS).map(([id, f]) => (
                <option key={id} value={id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            Default mode
            <select
              value={theme.defaultMode}
              onChange={(e) => setTheme({ ...theme, defaultMode: e.target.value as ThemeConfig['defaultMode'] })}
              className={inputClass}
            >
              <option value="system">Match visitor's system</option>
              <option value="light">Always light</option>
              <option value="dark">Always dark</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
            Default language
            <select
              value={theme.languageId ?? 'en'}
              onChange={(e) => setTheme({ ...theme, languageId: e.target.value as Lang })}
              className={inputClass}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-400">
              Visitors can still switch languages for their own session; this is only the default.
            </span>
          </label>
        </Card>

        <Card as="fieldset" className="flex flex-col gap-3">
          <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Footer</legend>
          {(['orgName', 'address', 'contactEmail', 'contactPhone'] as const).map((key) => (
            <label key={key} className="flex flex-col gap-1 text-sm capitalize text-slate-600 dark:text-slate-300">
              {key}
              <input value={footer[key]} onChange={(e) => setFooter({ ...footer, [key]: e.target.value })} className={inputClass} />
            </label>
          ))}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(['facebook', 'instagram', 'x', 'youtube'] as const).map((key) => (
              <label key={key} className="flex flex-col gap-1 text-sm capitalize text-slate-600 dark:text-slate-300">
                {key}
                <input
                  value={footer.socials[key] ?? ''}
                  onChange={(e) => setFooter({ ...footer, socials: { ...footer.socials, [key]: e.target.value } })}
                  placeholder="https://…"
                  className={inputClass}
                />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
              Terms & conditions URL
              <input
                value={footer.termsUrl}
                onChange={(e) => setFooter({ ...footer, termsUrl: e.target.value })}
                placeholder="https://…"
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
              Privacy policy URL
              <input
                value={footer.privacyUrl}
                onChange={(e) => setFooter({ ...footer, privacyUrl: e.target.value })}
                placeholder="https://…"
                className={inputClass}
              />
            </label>
          </div>
        </Card>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {saved && <p className="text-sm text-emerald-600">Saved.</p>}

        <button type="submit" disabled={saving} className={buttonVariants('primary', 'md', 'self-start')}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
    </div>
  )
}
