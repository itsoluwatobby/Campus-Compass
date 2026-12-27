import { useState, useSyncExternalStore } from 'react'

export type ColorScheme = 'light' | 'dark'
type DefaultMode = 'light' | 'dark' | 'system'

function overrideKey(tenantSlug: string) {
  return `campus-compass:mode-override:${tenantSlug}`
}

function subscribeToSystemScheme(callback: () => void) {
  const mql = window.matchMedia('(prefers-color-scheme: dark)')
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getSystemScheme(): ColorScheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** A visitor's explicit light/dark toggle is a per-browser override on top of the tenant's default. */
export function useColorScheme(tenantSlug: string, defaultMode: DefaultMode) {
  const [override, setOverride] = useState<ColorScheme | null>(
    () => (localStorage.getItem(overrideKey(tenantSlug)) as ColorScheme | null) ?? null,
  )
  // The live system-preference subscription is the one genuinely external piece of state here;
  // useSyncExternalStore is the correct primitive for it, which lets `scheme` itself be a plain
  // derived value instead of effect-synchronized state.
  const systemScheme = useSyncExternalStore(subscribeToSystemScheme, getSystemScheme, (): ColorScheme => 'light')

  const scheme: ColorScheme = override ?? (defaultMode === 'system' ? systemScheme : defaultMode)

  function toggle() {
    const next: ColorScheme = scheme === 'dark' ? 'light' : 'dark'
    localStorage.setItem(overrideKey(tenantSlug), next)
    setOverride(next)
  }

  return { scheme, toggle }
}
