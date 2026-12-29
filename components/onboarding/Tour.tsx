'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'

/**
 * Tour por las pantallas de verdad: va llevando de una a otra y señala lo importante. Solo enseña, no se puede tocar
 * nada mientras dura, así que no guarda nada. Cada parada busca el elemento visible con ese data-tour.
 */
type Stop = { target: string; path: string; query?: string; title: string; text: string }

const STOPS: Stop[] = [
  { target: 'resumen', path: '/', title: 'Tu mes, de un vistazo', text: 'En Inicio ves cuánto llevas gastado y cuánto te queda en cada partida.' },
  { target: 'nuevo', path: '/', title: 'Apunta desde aquí', text: 'Este botón está en todas las pantallas. Sirve para gastos y para ingresos.' },
  {
    target: 'mes-declarado',
    path: '/',
    query: 'action=new-transaction',
    title: 'El mes en el que cuenta',
    text: 'El mes declarado puede no ser el del pago. Si cobras la nómina el 30 de enero para vivir en febrero, pon febrero.',
  },
  { target: 'analitica', path: '/analytics', title: 'Entiende tus gastos', text: 'General resume, Detalle enseña y corrige cada movimiento, Comparador enfrenta meses y Presupuestos dice cómo vas.' },
  { target: 'nueva-vertical', path: '/settings', query: 'section=verticales', title: 'Crea más verticales', text: 'Para una subvertical nueva, toca «+ Subvertical» dentro de su vertical.' },
  { target: 'menu-config', path: '/settings', query: 'section=verticales', title: 'Lo demás, en Configuración', text: 'Desliza esta fila: gastos recurrentes, notificaciones, widget, presupuestos y ayuda.' },
  { target: 'presupuestos', path: '/budgets', title: 'Cambia tu presupuesto', text: 'Aquí cambias los importes cuando quieras. Más abajo eliges qué verticales van a cada partida.' },
]

const EVENT = 'mybrain:tour'
const GAP = 8

export function startTour(idFamily: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: idFamily }))
}

type Box = { top: number; left: number; width: number; height: number }

const findTarget = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)).find((element) => element.getClientRects().length > 0) ?? null

/** Va en el layout raíz: así sigue vivo al cambiar de pantalla */
export default function TourHost() {
  const router = useRouter()
  const pathname = usePathname()
  const [tour, setTour] = useState<{ idFamily: string; index: number } | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const stop = tour ? STOPS[tour.index] : null
  const last = tour?.index === STOPS.length - 1

  useEffect(() => {
    const onStart = (event: Event) => setTour({ idFamily: (event as CustomEvent<string>).detail, index: 0 })
    // «Atrás» del navegador: la persona se va por su cuenta
    const onLeave = () => setTour(null)
    window.addEventListener(EVENT, onStart)
    window.addEventListener('popstate', onLeave)
    return () => {
      window.removeEventListener(EVENT, onStart)
      window.removeEventListener('popstate', onLeave)
    }
  }, [])

  useEffect(() => {
    setBox(null)
    if (!tour) return
    const { path, query } = STOPS[tour.index]
    router.push(`${path}?family=${tour.idFamily}${query ? `&${query}` : ''}`)
    cardRef.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setTour(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tour, router])

  // La pantalla carga datos y se mueve: se sigue al elemento mientras dura la parada
  useEffect(() => {
    if (!stop || pathname !== stop.path) return
    let scrolledTo = NaN
    const follow = () => {
      const element = findTarget(stop.target)
      if (!element) return setBox(null)
      let rect = element.getBoundingClientRect()
      const position = Math.round(rect.top + window.scrollY)
      if (getComputedStyle(element).position !== 'fixed' && !element.closest('.app-bottom-nav, .app-sidebar') && position !== scrolledTo) {
        scrolledTo = position
        window.scrollTo({ top: Math.max(0, position - Math.max(90, (window.innerHeight - rect.height) / 3)) })
        rect = element.getBoundingClientRect()
      }
      const next = { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
      setBox((old) => (old && old.top === next.top && old.left === next.left && old.width === next.width && old.height === next.height ? old : next))
    }
    follow()
    const timer = setInterval(follow, 120)
    return () => clearInterval(timer)
  }, [stop, pathname])

  if (!tour || !stop) return null

  const height = window.innerHeight
  const ring = box && {
    top: Math.max(box.top - GAP, 4),
    left: Math.max(box.left - GAP, 4),
    right: Math.min(box.left + box.width + GAP, document.documentElement.clientWidth - 4),
    bottom: Math.min(box.top + box.height + GAP, height - 4),
  }
  // La tarjeta, pegada a lo que señala: debajo si cabe; si no, encima; si es muy grande, abajo del todo
  const CARD = 210
  const place = !ring || (ring.bottom + CARD > height && ring.top < CARD) ? { bottom: 'calc(env(safe-area-inset-bottom) + 16px)' } : ring.bottom + CARD <= height ? { top: ring.bottom + 12 } : { bottom: height - ring.top + 12 }

  const finish = () => {
    setTour(null)
    router.push(`/?family=${tour.idFamily}`)
  }

  return (
    <div className={`fixed inset-0 z-[80] touch-none ${ring ? '' : 'bg-slate-900/60'}`}>
      {ring && (
        <span
          aria-hidden
          className="pointer-events-none fixed rounded-2xl ring-[3px] ring-[#90EBD6] motion-safe:transition-all motion-safe:duration-200"
          style={{ top: ring.top, left: ring.left, width: ring.right - ring.left, height: Math.max(ring.bottom - ring.top, 0), boxShadow: '0 0 0 3px #90EBD6, 0 0 0 9999px rgba(15,23,42,.6)' }}
        />
      )}
      <div ref={cardRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Tour por la app" className="fixed inset-x-4 mx-auto max-w-sm rounded-2xl bg-white p-4 shadow-2xl focus:outline-none" style={place}>
        <div aria-live="polite">
          <p className="text-lg font-bold text-gray-900">{stop.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-gray-700">{stop.text}</p>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm tabular-nums text-gray-500">
            {tour.index + 1} de {STOPS.length}
          </span>
          <div className="flex gap-1">
            {!last && (
              <button type="button" onClick={() => setTour(null)} className="min-h-[44px] px-3 text-sm font-medium text-gray-500">
                Salir
              </button>
            )}
            <button type="button" onClick={() => (last ? finish() : setTour({ ...tour, index: tour.index + 1 }))} className="min-h-[44px] rounded-xl bg-[#0d9488] px-5 font-semibold text-white">
              {last ? 'Terminar' : 'Siguiente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function TourButton({ idFamily, className }: { idFamily: string; className: string }) {
  return (
    <button type="button" onClick={() => startTour(idFamily)} className={className}>
      Ver la app por dentro (1 min)
    </button>
  )
}
