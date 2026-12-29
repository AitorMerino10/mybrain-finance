'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { TOUR_STOPS } from './tour-stops'

/**
 * Tour por las pantallas de verdad. Para pasar de una a otra se toca el botón real, así se aprende el camino.
 * Lo demás no se puede tocar mientras dura, y no guarda nada. Las paradas están en tour-stops.ts.
 */
const EVENT = 'mybrain:tour'
const GAP = 8
/** Si lo que se señala no aparece en este tiempo, se deja seguir igualmente */
const PATIENCE_MS = 6000
/** Lo que ocupa la tarjeta, para decidir dónde cabe */
const CARD_HEIGHT = 230

type Start = { idFamily: string; first: number; last: number; back: string }

/** Entero, o solo un capítulo: todos salen de Inicio. Al terminar se vuelve a `back` */
export function startTour(idFamily: string, only?: { chapter: string; back: string }) {
  const inside = TOUR_STOPS.flatMap((stop, index) => (!only || stop.chapter === only.chapter ? [index] : []))
  if (inside.length === 0) return
  const detail: Start = { idFamily, first: inside[0], last: inside[inside.length - 1], back: only?.back ?? `/?family=${idFamily}` }
  window.dispatchEvent(new CustomEvent(EVENT, { detail }))
}

type Box = { top: number; left: number; width: number; height: number }

function findTarget(target: string | string[]): HTMLElement | null {
  for (const name of Array.isArray(target) ? target : [target]) {
    const visible = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)).find((element) => element.getClientRects().length > 0)
    if (visible) return visible
  }
  return null
}

/** Deja el elemento a la vista, también dentro de filas y tablas que se deslizan */
function reveal(element: HTMLElement) {
  if (element.closest('.app-bottom-nav, .app-sidebar')) return
  element.scrollIntoView({ block: 'nearest', inline: 'center' })
  const rect = element.getBoundingClientRect()
  window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - Math.max(90, (window.innerHeight - rect.height) / 3)) })
}

/** Va en el layout raíz: así sigue vivo al cambiar de pantalla */
export default function TourHost() {
  const router = useRouter()
  const [tour, setTour] = useState<(Start & { index: number }) | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [gaveUp, setGaveUp] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const index = tour?.index ?? -1
  const stop = tour ? TOUR_STOPS[index] : null
  const last = tour !== null && index === tour.last

  useEffect(() => {
    const onStart = (event: Event) => {
      const start = (event as CustomEvent<Start>).detail
      setTour({ ...start, index: start.first })
      router.push(`/?family=${start.idFamily}`)
    }
    // «Atrás» del navegador: la persona se va por su cuenta
    const onLeave = () => setTour(null)
    window.addEventListener(EVENT, onStart)
    window.addEventListener('popstate', onLeave)
    return () => {
      window.removeEventListener(EVENT, onStart)
      window.removeEventListener('popstate', onLeave)
    }
  }, [router])

  useEffect(() => {
    if (index < 0) return
    cardRef.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setTour(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index])

  // La pantalla carga datos y se mueve: se sigue al elemento mientras dura la parada
  useEffect(() => {
    setBox(null)
    setGaveUp(false)
    if (index < 0) return
    const { target, prepare } = TOUR_STOPS[index]
    const startedAt = Date.now()
    let revealed: HTMLElement | null = null
    let revealedAt = NaN
    const follow = () => {
      prepare?.()
      const element = findTarget(target)
      if (!element) {
        setBox(null)
        if (Date.now() - startedAt > PATIENCE_MS) setGaveUp(true)
        return
      }
      const position = Math.round(element.getBoundingClientRect().top + window.scrollY)
      if (element !== revealed || position !== revealedAt) {
        reveal(element)
        revealed = element
        revealedAt = Math.round(element.getBoundingClientRect().top + window.scrollY)
      }
      const rect = element.getBoundingClientRect()
      setBox((old) =>
        old && old.top === rect.top && old.left === rect.left && old.width === rect.width && old.height === rect.height
          ? old
          : { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
      )
    }
    follow()
    const timer = setInterval(follow, 120)
    return () => clearInterval(timer)
  }, [index])

  if (!tour || !stop) return null

  const height = window.innerHeight
  const ring = box && {
    top: Math.max(box.top - GAP, 4),
    left: Math.max(box.left - GAP, 4),
    right: Math.min(box.left + box.width + GAP, document.documentElement.clientWidth - 4),
    bottom: Math.min(box.top + box.height + GAP, height - 4),
  }
  // La tarjeta, pegada a lo que señala: debajo si cabe; si no, encima; si es muy grande, abajo del todo
  const place =
    !ring || (ring.bottom + CARD_HEIGHT > height && ring.top < CARD_HEIGHT)
      ? { bottom: 'calc(env(safe-area-inset-bottom) + 16px)' }
      : ring.bottom + CARD_HEIGHT <= height
        ? { top: ring.bottom + 12 }
        : { bottom: height - ring.top + 12 }

  const advance = () => {
    if (last) {
      setTour(null)
      router.push(tour.back)
      return
    }
    if (stop.tap) {
      const element = findTarget(stop.target)
      if (element) element.click()
      else if (stop.tap.go) router.push(`${stop.tap.go}${stop.tap.go.includes('?') ? '&' : '?'}family=${tour.idFamily}`)
    }
    setTour({ ...tour, index: index + 1 })
  }

  const position = index - tour.first + 1
  const count = tour.last - tour.first + 1
  const waiting = !box && !gaveUp
  const ringStyle = ring && { top: ring.top, left: ring.left, width: ring.right - ring.left, height: Math.max(ring.bottom - ring.top, 0) }

  return (
    <div className={`fixed inset-0 z-[80] touch-none ${ring ? '' : 'bg-slate-900/60'}`}>
      {ringStyle && (
        <span
          aria-hidden
          className="pointer-events-none fixed rounded-2xl"
          style={{ ...ringStyle, boxShadow: '0 0 0 3px #90EBD6, 0 0 0 9999px rgba(15,23,42,.6)' }}
        />
      )}
      {ringStyle && stop.tap && (
        <button type="button" onClick={advance} aria-label={stop.title} className="fixed rounded-2xl" style={ringStyle}>
          <span aria-hidden className="absolute inset-0 rounded-2xl ring-4 ring-[#90EBD6] motion-safe:animate-ping" />
        </button>
      )}
      <div ref={cardRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Tour por la app" className="fixed inset-x-4 mx-auto max-w-sm rounded-2xl bg-white p-4 shadow-2xl focus:outline-none" style={place}>
        <div className="mb-2 h-1 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-label="Avance del tour" aria-valuemin={1} aria-valuemax={count} aria-valuenow={position}>
          <div className="h-full rounded-full bg-[#0d9488] transition-all duration-300" style={{ width: `${(position / count) * 100}%` }} />
        </div>
        <div aria-live="polite">
          <p className="text-xs font-semibold text-[#0d9488]">{stop.chapter}</p>
          <p className="text-lg font-bold leading-snug text-gray-900">
            {stop.tap && <span aria-hidden>👆 </span>}
            {stop.title}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-gray-700">{stop.text}</p>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          {last ? (
            <span />
          ) : (
            <button type="button" onClick={() => setTour(null)} className="-ml-2 min-h-[44px] px-2 text-sm font-medium text-gray-500">
              Salir
            </button>
          )}
          <button type="button" onClick={advance} disabled={waiting} className="min-h-[44px] rounded-xl bg-[#0d9488] px-5 font-semibold text-white disabled:bg-gray-200 disabled:text-gray-500">
            {waiting ? 'Cargando…' : last ? 'Terminar' : 'Siguiente'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function TourButton({ idFamily, className }: { idFamily: string; className: string }) {
  return (
    <button type="button" onClick={() => startTour(idFamily)} className={className}>
      Ver la app por dentro (3 min)
    </button>
  )
}
