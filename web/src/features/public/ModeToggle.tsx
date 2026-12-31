import { useThemeMode } from '../../theming/ThemeProvider'

export function ModeToggle() {
  const { scheme, toggle } = useThemeMode()

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="rounded-full border border-slate-300/50 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-slate-500/10"
    >
      {scheme === 'dark' ? '☀️ Light' : '🌙 Dark'}
    </button>
  )
}
