import { BRAIN_FOLDS, BRAIN_HALF } from '@/lib/app-logo'
import { SPLASH_SLOGAN } from '@/lib/app-splash'

export type SplashSection = 'finance' | 'relojes' | 'inversiones' | 'ropa'

/** Color de la barra del navegador / estado del móvil en cada sección */
export const SECTION_THEME_COLOR: Record<SplashSection, string> = { finance: '#121418', relojes: '#183A2B', inversiones: '#0E1A2E', ropa: '#F2CFA5' }

/** Cambia el color que Safari/Chrome pintan arriba. */
export function setThemeColor(color: string) {
  if (typeof document === 'undefined') return
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color))
}

export type Splash = { bg: string; fg: string; accent: string; name: string; slogan: string; italic: boolean }
export const SPLASHES: Record<SplashSection, Splash> = {
  finance: { bg: '#121418', fg: '#F2F2F0', accent: '#90EBD6', name: 'finance', slogan: SPLASH_SLOGAN, italic: false },
  relojes: { bg: '#183A2B', fg: '#F4EFE3', accent: '#C9A55C', name: 'watches', slogan: 'No es lujo ni estatus: es la historia que hay detrás', italic: true },
  inversiones: { bg: '#0E1A2E', fg: '#EEF1F5', accent: '#8EC5FF', name: 'inversiones', slogan: 'Es el mercado, amigo', italic: false },
  ropa: { bg: '#F2CFA5', fg: '#2B211A', accent: '#873709', name: 'moda', slogan: 'Compra menos, elige bien y haz que dure', italic: false },
}

function Half({ color }: { color: string }) {
  return (
    <g fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={BRAIN_HALF} />
      {BRAIN_FOLDS.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  )
}

export function SectionIcon({ section, accent, bg }: { section: SplashSection; accent: string; bg: string }) {
  if (section === 'ropa') {
    // Americana, vale para todos
    return (
      <svg width="56" height="56" viewBox="0 0 96 96" aria-hidden="true">
        <path d="M36 12 L20 19 C15 21 13 25 12.5 30 L9 74 L21 76 L24 42 L24 84 H72 L72 42 L75 76 L87 74 L83.5 30 C83 25 81 21 76 19 L60 12 L48 24 Z" fill={accent} />
        <path d="M36 12 L31 28 L37 31 L34 35 L48 56 L62 35 L59 31 L65 28 L60 12 M48 56 V84" fill="none" stroke={bg} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M31 66 H39 M57 66 H65" stroke={bg} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="52.5" cy="63" r="1.8" fill={bg} />
      </svg>
    )
  }
  if (section === 'inversiones') {
    return (
      <svg width="56" height="56" viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r="34" fill={accent} />
        <path d="M28 62 L42 48 L52 56 L68 36" fill="none" stroke={bg} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M58 36 H68 V46" fill="none" stroke={bg} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (section === 'relojes') {
    return (
      <svg width="56" height="56" viewBox="0 0 96 96" aria-hidden="true">
        <rect x="34" y="4" width="28" height="88" rx="6" fill={accent} opacity="0.6" />
        <circle cx="48" cy="48" r="30" fill={accent} />
        <circle cx="48" cy="48" r="24" fill={bg} />
        <path d="M48 48 L38 40 M48 48 L60 38" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="48" cy="48" r="3" fill={accent} />
      </svg>
    )
  }
  return (
    <svg width="56" height="56" viewBox="0 0 96 96" aria-hidden="true">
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
      <div className="relative h-[107px] w-[140px]">
        <div className="section-splash-icon absolute left-[42px] top-[25px] h-14 w-14">
          <SectionIcon section={section} accent={s.accent} bg={s.bg} />
        </div>
        <svg width="140" height="107" viewBox="-24 -4 168 128" className="relative overflow-visible" aria-hidden="true">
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
      <div className="section-splash-text mt-10 flex flex-col gap-1.5">
        <p className="text-[min(7vw,28px)] font-semibold leading-tight" style={{ color: s.fg }}>
          mybrain <span className="font-medium" style={{ color: s.accent }}>{s.name}</span>
        </p>
        <p className={`text-[min(3.6vw,15px)] ${s.italic ? 'italic' : ''}`} style={{ color: s.accent }}>
          {s.slogan}
        </p>
      </div>
    </div>
  )
}
