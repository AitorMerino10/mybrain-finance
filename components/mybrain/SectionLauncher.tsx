'use client'

import { useEffect } from 'react'
import { goToSection } from '@/components/SectionTransition'
import { SectionIcon, SPLASHES, setThemeColor, type SplashSection } from '@/components/SectionSplash'
import { BrainMark, LOGO_BG } from '@/lib/app-logo'
import { APP_SLOGAN } from '@/lib/app-splash'

const SECTIONS: { key: SplashSection; label: string; href: string }[] = [
  { key: 'finance', label: 'Finance', href: '/' },
  { key: 'relojes', label: 'Watches', href: '/mybrain/relojes' },
  { key: 'inversiones', label: 'Inversiones', href: '/mybrain/inversiones' },
  { key: 'ropa', label: 'Moda', href: '/mybrain/ropa' },
  { key: 'gastro', label: 'Gastro', href: '/mybrain/gastro' },
]

interface SectionLauncherProps {
  firstName: string
  /** Línea pequeña bajo el lema de cada tarjeta (null = no se muestra). */
  details: Record<SplashSection, string | null>
}

/** Inicio de mybrain: una tarjeta por sección, con sus colores y su pantalla de entrada. */
export default function SectionLauncher({ firstName, details }: SectionLauncherProps) {
  // Al volver aquí desde una sección, la barra del navegador recupera el color del inicio.
  useEffect(() => {
    setThemeColor(LOGO_BG)
  }, [])

  return (
    <div
      className="flex min-h-[100svh] flex-col px-5 sm:px-8"
      style={{
        background: LOGO_BG,
        paddingTop: 'max(env(safe-area-inset-top), 1.5rem)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 1.5rem)',
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
        <header className="flex items-center gap-3 pt-2 sm:pt-6">
          <BrainMark size={40} />
          <div className="min-w-0">
            <p className="text-xl font-bold leading-none text-[#121418]">mybrain</p>
            <p className="mt-1 text-xs leading-none text-[#121418]/55">{APP_SLOGAN}</p>
          </div>
        </header>

        <h1 className="mt-10 text-3xl font-semibold tracking-tight text-[#121418] sm:mt-14 sm:text-4xl">
          {firstName ? `Hola, ${firstName}` : 'Hola'}
        </h1>
        <p className="mt-2 text-sm text-[#121418]/60 sm:text-base">¿A dónde vamos hoy?</p>

        <nav className="mt-8 grid flex-1 grid-cols-1 gap-4 pb-2 sm:mt-10 sm:flex-none sm:grid-cols-2 sm:gap-5 lg:grid-cols-5">
          {SECTIONS.map(({ key, label, href }) => {
            const s = SPLASHES[key]
            const detail = details[key]
            return (
              <a
                key={key}
                href={href}
                onClick={(e) => {
                  // Clic normal: pantalla de entrada de la sección. Con Cmd/Ctrl se abre como enlace.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                  e.preventDefault()
                  goToSection(key, href)
                }}
                className="group relative flex min-h-[150px] flex-col justify-between overflow-hidden rounded-3xl p-6 shadow-[0_10px_30px_-12px_rgba(18,20,24,0.45)] transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.99] sm:min-h-[220px] lg:min-h-[300px] sm:p-7"
                style={{ background: s.bg }}
              >
                <div className="flex items-start justify-between">
                  <SectionIcon section={key} accent={s.accent} bg={s.bg} />
                  <svg
                    className="h-6 w-6 opacity-60 transition-transform duration-200 group-hover:translate-x-1"
                    style={{ color: s.fg }}
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    stroke="currentColor"
                    aria-hidden
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
                <div className="mt-6">
                  <p className="text-2xl font-semibold leading-tight" style={{ color: s.fg }}>
                    {label}
                  </p>
                  <p className={`mt-1 text-sm ${s.italic ? 'italic' : ''}`} style={{ color: s.accent }}>
                    {s.slogan}
                  </p>
                  {detail && (
                    <p className="mt-3 text-xs font-medium uppercase tracking-[0.12em] opacity-60" style={{ color: s.fg }}>
                      {detail}
                    </p>
                  )}
                </div>
              </a>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
