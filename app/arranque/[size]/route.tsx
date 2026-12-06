import { ImageResponse } from 'next/og'
import { BrainMark, LOGO_BG } from '@/lib/app-logo'
import { splashSizes } from '@/lib/app-splash'

// Imágenes de arranque de iOS (apple-touch-startup-image): lo que se ve al abrir la app instalada, antes de que cargue.
// Mismas proporciones que el componente SplashScreen para que el paso de una a otra sea imperceptible.
export const dynamicParams = false
export function generateStaticParams() {
  return splashSizes.map((size) => ({ size }))
}

export function GET(_request: Request, { params }: { params: { size: string } }) {
  const [width, height] = params.size.split('x').map(Number)
  const w = width || 1170
  const h = height || 2532
  // Solo el cerebro, centrado y del mismo tamaño que en SplashScreen; el nombre aparece después, ya animado
  const logo = Math.round(Math.min(w * 0.28, 140 * (w / 390)))
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: LOGO_BG }}>
        <BrainMark size={logo} />
      </div>
    ),
    { width: w, height: h }
  )
}
