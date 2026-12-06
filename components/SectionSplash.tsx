import { AppLogoSvg } from '@/lib/app-logo'
import { SPLASH_SLOGAN } from '@/lib/app-splash'

export type SplashSection = 'finance' | 'relojes'

/** Color de la barra del navegador / estado del móvil en cada sección */
export const SECTION_THEME_COLOR: Record<SplashSection, string> = { finance: '#12222E', relojes: '#183A2B' }

/** Cambia el color que Safari/Chrome pintan arriba (si no, se queda el azul de Finance). */
export function setThemeColor(color: string) {
  if (typeof document === 'undefined') return
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color))
}

const SPLASHES: Record<SplashSection, { bg: string; accent: string; subtitle: string | null; slogan: string; logo: 'finance' | 'watches' }> = {
  finance: { bg: '#12222E', accent: '#90EBD6', subtitle: null, slogan: SPLASH_SLOGAN, logo: 'finance' },
  relojes: {
    bg: '#183A2B',
    accent: '#C9A55C',
    subtitle: 'watches',
    slogan: 'La única pasión que nunca se atrasa',
    logo: 'watches',
  },
}

/** Pantalla de entrada de cada sección: logo, nombre y lema, con la barrita de carga. */
export default function SectionSplash({ section, className = '' }: { section: SplashSection; className?: string }) {
  const s = SPLASHES[section]
  return (
    <div
      className={`flex flex-col items-center justify-center px-6 pb-[4svh] text-center ${className}`}
      style={{ background: s.bg }}
      aria-hidden="true"
    >
      <div className="h-[min(28vw,140px)] w-[min(28vw,140px)] [&>svg]:h-full [&>svg]:w-full">
        <AppLogoSvg size={140} idSuffix={`-splash-${section}`} variant={s.logo} />
      </div>
      <p className="mt-[min(5vw,25px)] text-[min(8.5vw,38px)] font-bold leading-tight text-white">
        MyBrain
        {s.subtitle && <span className="font-medium" style={{ color: s.accent }}> {s.subtitle}</span>}
      </p>
      <p className={`mt-[min(2vw,10px)] text-[min(4vw,17px)] ${section === 'relojes' ? 'italic' : ''}`} style={{ color: s.accent }}>
        {s.slogan}
      </p>
      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+9svh)] h-[3px] w-[min(24vw,96px)] overflow-hidden rounded-full bg-white/10">
        <span className="section-splash-bar block h-full w-2/5 rounded-full" style={{ background: s.accent }} />
      </div>
    </div>
  )
}
