export const DEFAULT_FONT_ID = 'default'

// Self-hosted via @fontsource (no runtime Google Fonts CDN request) — each entry's `load()` is a
// dynamic import so only the tenant's actually-selected font ships to that page, not all three.
export const CURATED_FONTS: Record<string, { label: string; family: string; load: () => Promise<unknown> }> = {
  default: {
    label: 'Inter (default)',
    family: '"Inter", system-ui, sans-serif',
    load: () => import('@fontsource/inter/400.css'),
  },
  serif: {
    label: 'Merriweather',
    family: '"Merriweather", Georgia, serif',
    load: () => import('@fontsource/merriweather/400.css'),
  },
  rounded: {
    label: 'Poppins',
    family: '"Poppins", system-ui, sans-serif',
    load: () => import('@fontsource/poppins/400.css'),
  },
}

export function resolveFontFamily(fontId: string): string {
  return CURATED_FONTS[fontId]?.family ?? CURATED_FONTS[DEFAULT_FONT_ID].family
}
