interface LogoProps {
  size?: number
  withWordmark?: boolean
  className?: string
}

/**
 * Hand-authored SVG mark (no external asset) — a compass needle in a gradient ring, doubling as
 * the brand identity for marketing/dashboard chrome and the base for favicon/app-icon exports
 * (see public/favicon.svg, which mirrors this markup flattened for static serving).
 */
export function Logo({ size = 32, withWordmark = false, className = '' }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="logo-ring" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#4338ca" />
          </linearGradient>
          <linearGradient id="logo-needle-n" x1="50" y1="8" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="url(#logo-ring)" />
        <circle cx="50" cy="50" r="46" fill="none" stroke="white" strokeOpacity="0.25" strokeWidth="2" />
        {[0, 90, 180, 270].map((deg) => (
          <rect key={deg} x="48.5" y="6" width="3" height="8" rx="1.5" fill="white" fillOpacity="0.7" transform={`rotate(${deg} 50 50)`} />
        ))}
        <path d="M50 20 L60 50 L50 58 L40 50 Z" fill="url(#logo-needle-n)" />
        <path d="M50 80 L60 50 L50 42 L40 50 Z" fill="#1e1b4b" fillOpacity="0.85" />
        <circle cx="50" cy="50" r="6" fill="white" />
        <circle cx="50" cy="50" r="6" fill="none" stroke="#4338ca" strokeWidth="2" />
      </svg>
      {withWordmark && <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Campus Compass</span>}
    </span>
  )
}
