/**
 * Logo de mybrain: un cerebro macizo sobre blanco perla.
 * Es el mismo para todas las secciones; en cada una el cerebro toma su color.
 */
export const LOGO_BG = '#F4F2EC'
export const BRAIN_INK = '#121418'

export type LogoVariant = 'finance' | 'watches' | 'neutral'
const BRAIN_COLOR: Record<LogoVariant, string> = { finance: BRAIN_INK, watches: '#183A2B', neutral: BRAIN_INK }

/** Mitad izquierda del cerebro (la derecha es su reflejo) y sus pliegues, en un lienzo de 120 × 120. */
export const BRAIN_HALF = 'M58 22 C46 14 30 18 27 30 C17 32 12 44 17 53 C10 60 12 74 22 78 C22 90 34 98 46 94 C50 101 58 100 58 96 Z'
export const BRAIN_FOLDS = ['M30 42 C38 40 44 46 42 54', 'M24 64 C32 60 40 64 40 72', 'M36 84 C42 78 50 80 52 86', 'M48 30 C44 36 48 42 54 42']

/** Una mitad: silueta rellena y pliegues en el color del fondo (sin fragmentos, para que también sirva al generar PNG). */
function brainHalf(color: string, cut: string, k: string) {
  return [
    <path key={`${k}-s`} d={BRAIN_HALF} fill={color} />,
    ...BRAIN_FOLDS.slice(0, 3).map((d, i) => (
      <path key={`${k}-${i}`} d={d} fill="none" stroke={cut} strokeWidth="4.5" strokeLinecap="round" />
    )),
  ]
}

/** Cerebro macizo suelto (sin fondo). */
export function BrainMark({ size, color = BRAIN_INK, cut = LOGO_BG }: { size: number; color?: string; cut?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      {brainHalf(color, cut, 'l')}
      <g transform="translate(120 0) scale(-1 1)">{brainHalf(color, cut, 'r')}</g>
    </svg>
  )
}

/**
 * Icono de la app. `rounded`: esquinas redondeadas (dentro de la app); sin él, cuadrado a sangre (iOS lo redondea).
 * `idSuffix` se mantiene por compatibilidad (ya no hay ids internos).
 */
export function AppLogoSvg({
  size,
  rounded = false,
  variant = 'finance',
}: {
  size: number
  rounded?: boolean
  idSuffix?: string
  variant?: LogoVariant
}) {
  const color = BRAIN_COLOR[variant]
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <rect width="120" height="120" rx={rounded ? 27 : 0} fill={LOGO_BG} />
      <g transform="translate(16.8 18.6) scale(0.72)">
        {brainHalf(color, LOGO_BG, 'l')}
        <g transform="translate(120 0) scale(-1 1)">{brainHalf(color, LOGO_BG, 'r')}</g>
      </g>
    </svg>
  )
}
