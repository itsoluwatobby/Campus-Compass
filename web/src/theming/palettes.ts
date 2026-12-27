export interface PaletteColors {
  primary: string
  secondary: string
  accent: string
}

export const DEFAULT_PALETTE_ID = 'default'

// Curated presets for v1 — "default" is the spec's lemon/white/deep-blue. Tenants can still go
// off-list via paletteId: 'custom' + themeConfig.colors.
export const CURATED_PALETTES: Record<string, { label: string; colors: PaletteColors }> = {
  default: {
    label: 'Lemon & Deep Blue',
    colors: { primary: '#1e3a8a', secondary: '#fde047', accent: '#1e3a8a' },
  },
  ocean: {
    label: 'Ocean',
    colors: { primary: '#0c4a6e', secondary: '#7dd3fc', accent: '#0ea5e9' },
  },
  rose: {
    label: 'Rose',
    colors: { primary: '#881337', secondary: '#fda4af', accent: '#e11d48' },
  },
}

export function resolvePaletteColors(themeConfig: {
  paletteId: string
  colors?: Partial<PaletteColors>
}): PaletteColors {
  if (themeConfig.paletteId === 'custom' && themeConfig.colors) {
    const preset = CURATED_PALETTES[DEFAULT_PALETTE_ID].colors
    return {
      primary: themeConfig.colors.primary ?? preset.primary,
      secondary: themeConfig.colors.secondary ?? preset.secondary,
      accent: themeConfig.colors.accent ?? preset.accent,
    }
  }
  return CURATED_PALETTES[themeConfig.paletteId]?.colors ?? CURATED_PALETTES[DEFAULT_PALETTE_ID].colors
}
