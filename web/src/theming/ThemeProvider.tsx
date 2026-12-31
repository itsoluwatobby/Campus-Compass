import { createContext, type ReactNode, useContext, useEffect } from 'react'
import type { Lang } from '../i18n/translations'
import { CURATED_FONTS, DEFAULT_FONT_ID, resolveFontFamily } from './fonts'
import { resolvePaletteColors } from './palettes'
import { type ColorScheme, useColorScheme } from './useColorScheme'

export interface ThemeConfig {
  paletteId: string
  colors?: { primary?: string; secondary?: string; accent?: string }
  fontId: string
  defaultMode: 'light' | 'dark' | 'system'
  /** Default language for this tenant's public pages; a visitor can still override for their session. */
  languageId?: Lang
}

interface ThemeProviderProps {
  tenantSlug: string
  themeConfig: ThemeConfig
  children: ReactNode
}

const ThemeModeContext = createContext<{ scheme: ColorScheme; toggle: () => void }>({
  scheme: 'light',
  toggle: () => {},
})
export function useThemeMode() {
  return useContext(ThemeModeContext)
}

/**
 * Scoped to tenant-facing routes only (mounted by TenantLayout) — the platform home/search page
 * and the Super Admin dashboard deliberately stay neutral rather than inheriting whatever tenant
 * was last viewed.
 */
export function ThemeProvider({ tenantSlug, themeConfig, children }: ThemeProviderProps) {
  const colors = resolvePaletteColors(themeConfig)
  const { scheme, toggle } = useColorScheme(tenantSlug, themeConfig.defaultMode)
  const fontId = themeConfig.fontId in CURATED_FONTS ? themeConfig.fontId : DEFAULT_FONT_ID

  useEffect(() => {
    CURATED_FONTS[fontId].load()
  }, [fontId])

  return (
    <div
      data-theme={scheme}
      style={
        {
          '--color-primary': colors.primary,
          '--color-secondary': colors.secondary,
          '--color-accent': colors.accent,
          fontFamily: resolveFontFamily(fontId),
          backgroundColor: scheme === 'dark' ? '#0f172a' : '#ffffff',
          color: scheme === 'dark' ? '#ffffff' : '#0f172a',
        } as React.CSSProperties
      }
      className="flex min-h-svh flex-col"
    >
      <ThemeModeContext.Provider value={{ scheme, toggle }}>{children}</ThemeModeContext.Provider>
    </div>
  )
}
