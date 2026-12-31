'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AppLogoSvg } from '@/lib/app-logo'
import { goToSection } from './SectionTransition'

/** Secciones de mybrain a las que se puede saltar desde el desplegable. */
export const APP_SECTIONS = [
  { key: 'finance', label: 'Finance', href: '/' },
  { key: 'relojes', label: 'Watches', href: '/mybrain/relojes' },
  { key: 'inversiones', label: 'Inversiones', href: '/mybrain/inversiones' },
  { key: 'ropa', label: 'Moda', href: '/mybrain/ropa' },
  { key: 'gastro', label: 'Gastro', href: '/mybrain/gastro' },
] as const

export type AppSectionKey = (typeof APP_SECTIONS)[number]['key']

type Theme = {
  text: string
  sub: string
  menuBg: string
  menuText: string
  menuActive: string
  menuHover: string
  border: string
}

export const THEMES: Record<AppSectionKey, Theme> = {
  finance: {
    text: '#FFFFFF',
    sub: '#94A3B8',
    menuBg: '#FFFFFF',
    menuText: '#0F172A',
    menuActive: '#E2E8F0',
    menuHover: '#F1F5F9',
    border: '#E2E8F0',
  },
  inversiones: {
    text: '#FFFFFF',
    sub: '#8EC5FF',
    menuBg: '#FFFFFF',
    menuText: '#0E1A2E',
    menuActive: '#E2E8F0',
    menuHover: '#F1F5F9',
    border: '#E2E8F0',
  },
  ropa: {
    text: '#2B211A',
    sub: '#873709',
    menuBg: '#FFFFFF',
    menuText: '#2B211A',
    menuActive: '#F5F1EB',
    menuHover: '#FAF7F3',
    border: '#E6DACB',
  },
  gastro: {
    text: '#FBF6EA',
    sub: '#DFCDB0',
    menuBg: '#FFFFFF',
    menuText: '#2B1B17',
    menuActive: '#F3EAD6',
    menuHover: '#FBF6EA',
    border: '#E5DAC5',
  },
  relojes: {
    text: '#F4EFE3',
    sub: '#C9D3C8',
    menuBg: '#FBF8F1',
    menuText: '#1B2A22',
    menuActive: '#F1EBDD',
    menuHover: '#F4EFE3',
    border: '#E2DAC6',
  },
}

interface AppSwitcherProps {
  current: AppSectionKey
  /** Si es false, el logo solo lleva al inicio de la sección (sin desplegable). */
  enabled?: boolean
  homeHref?: string
  logoSize?: number
  idSuffix?: string
  /** Tamaño del texto "mybrain" */
  large?: boolean
}

export default function AppSwitcher({
  current,
  enabled = true,
  homeHref,
  logoSize = 40,
  idSuffix = '-switcher',
  large = false,
}: AppSwitcherProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const theme = THEMES[current]
  const section = APP_SECTIONS.find((s) => s.key === current)!

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const label = (
    <>
      <AppLogoSvg size={logoSize} rounded idSuffix={idSuffix} variant={current === 'relojes' ? 'watches' : 'finance'} />
      <span className="flex min-w-0 flex-col text-left">
        <span className={`flex items-center gap-1 font-bold leading-none ${large ? 'text-2xl' : 'text-lg'}`} style={{ color: theme.text }}>
          mybrain
          {enabled && (
            <svg
              className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="2.5"
              stroke="currentColor"
              aria-hidden
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
          )}
        </span>
        <span className="mt-1 text-xs leading-none" style={{ color: theme.sub }}>
          {section.label.toLowerCase()}
        </span>
      </span>
    </>
  )

  if (!enabled) {
    return (
      <Link href={homeHref ?? section.href} className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-85">
        {label}
      </Link>
    )
  }

  return (
    <div className="relative min-w-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex min-w-0 items-center gap-2.5 rounded-lg transition-opacity hover:opacity-85"
      >
        {label}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-[60] mt-2 w-52 overflow-hidden rounded-lg border shadow-xl"
          style={{ background: theme.menuBg, borderColor: theme.border }}
        >
          <Link
            role="menuitem"
            href="/mybrain"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 border-b px-4 py-3 text-sm font-semibold transition-colors"
            style={{ color: theme.menuText, borderColor: theme.border }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = theme.menuHover
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = ''
            }}
          >
            Inicio
            <span className="ml-auto text-xs opacity-60">todas</span>
          </Link>
          {APP_SECTIONS.map((s) => {
            const active = s.key === current
            return (
              <Link
                key={s.key}
                role="menuitem"
                href={s.key === current && homeHref ? homeHref : s.href}
                onClick={(e) => {
                  setOpen(false)
                  if (active) return
                  // Pantalla de entrada propia de cada sección
                  e.preventDefault()
                  goToSection(s.key, s.href)
                }}
                className="flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-colors"
                style={{ color: theme.menuText, background: active ? theme.menuActive : undefined }}
                onMouseEnter={(e) => {
                  if (!active) e.currentTarget.style.background = theme.menuHover
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.background = ''
                }}
              >
                {s.label}
                {active && <span className="ml-auto text-xs opacity-60">aquí</span>}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
