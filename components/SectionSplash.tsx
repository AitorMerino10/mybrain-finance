import { BRAIN_FOLDS, BRAIN_HALF } from '@/lib/app-logo'
import { SPLASH_SLOGAN } from '@/lib/app-splash'

export type SplashSection = 'finance' | 'relojes' | 'inversiones' | 'ropa' | 'gastro'

/** Color de la barra del navegador / estado del móvil en cada sección */
export const SECTION_THEME_COLOR: Record<SplashSection, string> = { finance: '#121418', relojes: '#183A2B', inversiones: '#0E1A2E', ropa: '#F2CFA5', gastro: '#4A1218' }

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
  gastro: { bg: '#4A1218', fg: '#FBF6EA', accent: '#C9CF9A', name: 'gastro', slogan: 'Lo que se disfruta, se recuerda', italic: false },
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
  if (section === 'gastro') {
    // Una copa y un tenedor
    return (
      <svg width="56" height="56" viewBox="0 0 96 96" aria-hidden="true">
        <path d="M14 12 H52 L50 34 C48.5 46 42 52 33 52 C24 52 17.5 46 16 34 Z" fill={accent} />
        <path d="M33 52 V82 M19 84 H47" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" />
        <path d="M18 28 H48" stroke={bg} strokeWidth="3" />
        <path d="M64 12 V32 C64 38 67 41 72 41 C77 41 80 38 80 32 V12 M72 12 V84" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" />
      </svg>
    )
  }
  if (section === 'ropa') {
    // Dos bolsas de compra
    return (
      <svg width="56" height="56" viewBox="0 0 96 96" aria-hidden="true">
        <path d="M59 34 V27 C59 20 63.5 16 69 16 C74.5 16 79 20 79 27 V34" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
        <path d="M54 34 H84 L88 78 H54 Z" fill={accent} stroke={accent} strokeWidth="3" strokeLinejoin="round" />
        <path d="M12 42 H58 L62 84 H8 Z" fill={accent} stroke={bg} strokeWidth="4" strokeLinejoin="round" />
        <path d="M23 44 V35 C23 27 28.5 22 35 22 C41.5 22 47 27 47 35 V44" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
        <path d="M23 53 C23 61 28.5 65 35 65 C41.5 65 47 61 47 53" fill="none" stroke={bg} strokeWidth="3" strokeLinecap="round" />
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
