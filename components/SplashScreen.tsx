'use client'

import { useEffect, useState } from 'react'
import { BRAIN_FOLDS, BRAIN_HALF, BRAIN_INK, LOGO_BG } from '@/lib/app-logo'
import { APP_SLOGAN, SPLASH_TITLE } from '@/lib/app-splash'

/**
 * Pantalla de presentación al abrir la app instalada en el móvil: en vez de blanco mientras carga se ve el logo y el lema.
 * Va en el HTML del servidor (se pinta antes que nada) y se desvanece cuando la app ya ha cargado.
 * El CSS (globals.css) la limita a móvil con la app instalada y la quita sola si algo fallara.
 */
export default function SplashScreen() {
  const [hiding, setHiding] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    const startedAt = Date.now()
    let timer: ReturnType<typeof setTimeout>
    const hide = () => {
      // Se queda un momento mínimo para que no parpadee si carga muy rápido
      timer = setTimeout(() => setHiding(true), Math.max(0, 2200 - (Date.now() - startedAt)))
    }
    if (document.readyState === 'complete') hide()
    else window.addEventListener('load', hide, { once: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('load', hide)
    }
  }, [])

  useEffect(() => {
    if (!hiding) return
    const timer = setTimeout(() => setGone(true), 500)
    return () => clearTimeout(timer)
  }, [hiding])

  if (gone) return null

  return (
    <div id="app-splash" data-hiding={hiding} aria-hidden="true">
      {/* Mismo sitio y tamaño que en la imagen de arranque de iOS: el paso de una a otra no se nota */}
      <svg className="app-splash-logo" viewBox="0 0 120 120" aria-hidden="true">
        {(['l', 'r'] as const).map((k) => (
          <g key={k} className={k === 'l' ? 'app-splash-left' : 'app-splash-right'}>
            <g transform={k === 'r' ? 'translate(120 0) scale(-1 1)' : undefined}>
              <path d={BRAIN_HALF} fill={BRAIN_INK} />
              {BRAIN_FOLDS.slice(0, 3).map((d) => (
                <path key={d} d={d} fill="none" stroke={LOGO_BG} strokeWidth="4.5" strokeLinecap="round" />
              ))}
            </g>
          </g>
        ))}
      </svg>
      <div className="app-splash-text">
        <p className="app-splash-title brand-loader-word">
          {SPLASH_TITLE.split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${i * 0.12}s` }}>
              {ch}
            </span>
          ))}
        </p>
        <p className="app-splash-slogan">{APP_SLOGAN}</p>
      </div>
    </div>
  )
}
