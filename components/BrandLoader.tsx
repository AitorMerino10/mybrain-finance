'use client'

import { usePathname } from 'next/navigation'

export type LoaderTheme = 'finance' | 'watches' | 'ropa' | 'gastro'

const THEMES: Record<LoaderTheme, { bg: string; fg: string; sub: string }> = {
  finance: { bg: '#121418', fg: '#90EBD6', sub: '#A6AAB2' },
  watches: { bg: '#183A2B', fg: '#F4EFE3', sub: '#C9D3C8' },
  ropa: { bg: '#F2CFA5', fg: '#A9470F', sub: '#6F5F50' },
  gastro: { bg: '#4A1218', fg: '#FBF6EA', sub: '#DFCDB0' },
}

const WORD = 'mybrain'

export function themeForPath(pathname: string | null): LoaderTheme {
  if (pathname?.startsWith('/mybrain/ropa')) return 'ropa'
  if (pathname?.startsWith('/mybrain/gastro')) return 'gastro'
  return pathname?.startsWith('/mybrain/relojes') ? 'watches' : 'finance'
}

export default function BrandLoader({
  theme,
  className = 'fixed inset-0 z-[70]',
}: {
  theme?: LoaderTheme
  className?: string
}) {
  const pathname = usePathname()
  const t = THEMES[theme ?? themeForPath(pathname)]

  return (
    <div
      className={`${className} flex flex-col items-center justify-center`}
      style={{ background: t.bg }}
      role="status"
      aria-label="Cargando"
    >
      <div
        className="brand-loader-word text-4xl font-semibold tracking-tight"
        style={{ color: t.fg, fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
      >
        {WORD.split('').map((ch, i) => (
          <span key={i} style={{ animationDelay: `${i * 0.12}s` }}>
            {ch}
          </span>
        ))}
      </div>
      <div className="mt-3 text-xs uppercase tracking-[0.2em]" style={{ color: t.sub }}>
        Cargando
        <span className="brand-loader-dots">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </div>
    </div>
  )
}
