import { BRAIN_FOLDS, BRAIN_HALF } from '@/lib/app-logo'
import { SPLASH_SLOGAN } from '@/lib/app-splash'

export type SplashSection = 'finance' | 'relojes'

/** Color de la barra del navegador / estado del móvil en cada sección */
export const SECTION_THEME_COLOR: Record<SplashSection, string> = { finance: '#121418', relojes: '#183A2B' }

/** Cambia el color que Safari/Chrome pintan arriba. */
export function setThemeColor(color: string) {
  if (typeof document === 'undefined') return
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color))
}

type Splash = { bg: string; fg: string; accent: string; name: string; slogan: string; italic: boolean }
const SPLASHES: Record<SplashSection, Splash> = {
  finance: { bg: '#121418', fg: '#F2F2F0', accent: '#90EBD6', name: 'finance', slogan: SPLASH_SLOGAN, italic: false },
  relojes: { bg: '#183A2B', fg: '#F4EFE3', accent: '#C9A55C', name: 'watches', slogan: 'La única pasión que nunca se atrasa', italic: true },
}

function Half({ color }: { color: string }) {
  return (
    <g fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={BRAIN_HALF} />
      {BRAIN_FOLDS.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  )
}

function SectionIcon({ section, accent, bg }: { section: SplashSection; accent: string; bg: string }) {
  if (section === 'relojes') {
    return (
      <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
        <rect x="34" y="4" width="28" height="88" rx="6" fill={accent} opacity="0.6" />
        <circle cx="48" cy="48" r="30" fill={accent} />
        <circle cx="48" cy="48" r="24" fill={bg} />
        <path d="M48 48 L38 40 M48 48 L60 38" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="48" cy="48" r="3" fill={accent} />
      </svg>
    )
  }
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="34" fill={accent} />
      <circle cx="48" cy="48" r="27" fill="none" stroke={bg} strokeWidth="2.5" />
      <path d="M58 36 C52 30 40 31 37 40 C34 50 38 62 48 63 C53 63 56 61 58 58 M31 45 H50 M31 53 H48" fill="none" stroke={bg} strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

/** Entrada a una sección: el cerebro se abre, sale el icono de la sección y aparecen el nombre y el lema. */
export default function SectionSplash({ section, className = '' }: { section: SplashSection; className?: string }) {
  const s = SPLASHES[section]
  return (
    <div className={`flex flex-col items-center justify-center px-6 pb-[4svh] text-center ${className}`} style={{ background: s.bg }} aria-hidden="true">
      <div className="relative flex h-[180px] w-[180px] items-center justify-center">
        <div className="section-splash-icon absolute left-[42px] top-[42px]">
          <SectionIcon section={section} accent={s.accent} bg={s.bg} />
        </div>
        <svg width="180" height="180" viewBox="0 0 120 120" className="relative" aria-hidden="true">
          <g className="section-splash-left">
            <Half color={s.fg} />
          </g>
          <g className="section-splash-right">
            <g transform="translate(120 0) scale(-1 1)">
              <Half color={s.fg} />
            </g>
          </g>
        </svg>
      </div>
      <div className="section-splash-text mt-9 flex flex-col gap-2">
        <p className="text-[min(8.5vw,34px)] font-bold leading-tight" style={{ color: s.fg }}>
          mybrain <span className="font-medium" style={{ color: s.accent }}>{s.name}</span>
        </p>
        <p className={`text-[min(4vw,16px)] ${s.italic ? 'italic' : ''}`} style={{ color: s.accent }}>
          {s.slogan}
        </p>
      </div>
    </div>
  )
}
