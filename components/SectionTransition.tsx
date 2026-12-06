'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import SectionSplash, { SECTION_THEME_COLOR, setThemeColor, type SplashSection } from './SectionSplash'

const EVENT = 'mybrain:section-transition'
const MIN_VISIBLE_MS = 3200

/** Lanza la pantalla de entrada de una sección y navega a ella. */
export function goToSection(section: SplashSection, href: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { section, href } }))
}

/** Va en el layout raíz: así sobrevive al cambio entre Finance y mybrain. */
export default function SectionTransitionHost() {
  const router = useRouter()
  const pathname = usePathname()
  const [state, setState] = useState<{ section: SplashSection; target: string; startedAt: number } | null>(null)
  const [visible, setVisible] = useState(false)
  const [hiding, setHiding] = useState(false)
  const startPath = useRef<string | null>(null)

  useEffect(() => {
    const onStart = (e: Event) => {
      const { section, href } = (e as CustomEvent<{ section: SplashSection; href: string }>).detail
      const target = href.split('?')[0] || '/'
      startPath.current = window.location.pathname
      setState({ section, target, startedAt: Date.now() })
      setThemeColor(SECTION_THEME_COLOR[section])
      setHiding(false)
      setVisible(true)
      router.push(href)
    }
    window.addEventListener(EVENT, onStart)
    return () => window.removeEventListener(EVENT, onStart)
  }, [router])

  // Cuando ya estamos en la sección nueva (y ha pasado un mínimo), se desvanece.
  useEffect(() => {
    if (!state || !visible || hiding) return
    const arrived = state.target === '/' ? pathname === '/' : pathname === state.target || pathname.startsWith(`${state.target}/`)
    if (!arrived && pathname === startPath.current) return
    const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - state.startedAt))
    const t1 = setTimeout(() => setHiding(true), wait)
    return () => clearTimeout(t1)
  }, [pathname, state, visible, hiding])

  useEffect(() => {
    if (!hiding) return
    const t = setTimeout(() => {
      setVisible(false)
      setHiding(false)
      setState(null)
    }, 450)
    return () => clearTimeout(t)
  }, [hiding])

  // Por si algo falla, nunca se queda puesta más de 8 s.
  useEffect(() => {
    if (!visible) return
    const t = setTimeout(() => setHiding(true), 8000)
    return () => clearTimeout(t)
  }, [visible])

  if (!visible || !state) return null
  return (
    <SectionSplash
      section={state.section}
      className={`section-splash-enter fixed inset-0 z-[2147482000] transition-opacity duration-[450ms] ${hiding ? 'opacity-0' : 'opacity-100'}`}
    />
  )
}
