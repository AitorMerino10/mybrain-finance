'use client'

import { useEffect, useRef, useState } from 'react'
import { refreshApp } from '@/lib/app-refresh'

/** Lo que baja el indicador para que al soltar se refresque, y su tope */
const TRIGGER = 64
const MAX_PULL = 92
/** El indicador baja menos que el dedo, como en las apps del móvil */
const RESISTANCE = 0.45
/** La calculadora y la guía guardan pasos sin enviar: ahí no se refresca */
const EXCLUDED_PATHS = ['/budgets/calculator', '/auth', '/guia']

type Phase = 'idle' | 'pulling' | 'refreshing' | 'offline'

/** En el navegador este gesto ya existe: solo hace falta con la app instalada. */
function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

/** Ventanas y barras fijas, mapas, asas de arrastrar y listas ya desplazadas usan el dedo para otra cosa. */
function usesOwnGesture(target: EventTarget | null) {
  for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollTop > 0) return true
    const style = getComputedStyle(el)
    if (style.position === 'fixed' || style.touchAction === 'none') return true
  }
  return false
}

function isDraftField(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && ['text', 'number', 'tel', 'email', 'url'].includes(target.type) && !/^busca/i.test(target.placeholder)
}

/** Deslizar hacia abajo desde arriba del todo recarga la app. Va en el layout raíz: vale para todas las secciones. */
export default function PullToRefresh() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [pull, setPull] = useState(0)
  const busy = useRef(false)

  useEffect(() => {
    if (!isInstalled()) return
    const root = document.documentElement
    root.dataset.installed = 'true'

    let start: { x: number; y: number } | null = null
    let distance = 0
    const written = new Set<HTMLInputElement | HTMLTextAreaElement>()

    const reset = () => {
      start = null
      distance = 0
      setPull(0)
      setPhase('idle')
    }
    const hasDraft = () => Array.from(written).some((field) => field.isConnected && field.value.trim() !== '')

    const onInput = (event: Event) => {
      if (isDraftField(event.target)) written.add(event.target)
    }
    const onStart = (event: TouchEvent) => {
      if (busy.current) return
      if (event.touches.length !== 1) {
        if (start) reset()
        return
      }
      if (window.scrollY > 0 || root.dataset.hideBottomNav === 'true') return
      if (EXCLUDED_PATHS.some((path) => window.location.pathname.startsWith(path)) || usesOwnGesture(event.target)) return
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY }
      distance = 0
    }
    const onMove = (event: TouchEvent) => {
      if (!start) return
      const dx = event.touches[0].clientX - start.x
      const dy = event.touches[0].clientY - start.y
      if (distance === 0) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        // De lado (tarjetas, pestañas) o hacia arriba: no es este gesto
        if (dy <= Math.abs(dx)) {
          start = null
          return
        }
      }
      if (window.scrollY > 0) return reset()
      distance = Math.min(MAX_PULL, Math.max(1, dy * RESISTANCE))
      setPhase('pulling')
      setPull(distance)
    }
    const onEnd = async () => {
      if (!start) return
      const release = distance >= TRIGGER
      reset()
      if (!release) return
      if (hasDraft() && !window.confirm('Hay algo escrito sin guardar y se perderá. ¿Refrescar de todos modos?')) return
      busy.current = true
      setPull(TRIGGER)
      setPhase('refreshing')
      if (await refreshApp()) return
      setPhase('offline')
      setTimeout(() => {
        busy.current = false
        reset()
      }, 2500)
    }
    const onCancel = () => {
      if (start) reset()
    }

    const passive = { passive: true }
    document.addEventListener('input', onInput)
    document.addEventListener('touchstart', onStart, passive)
    document.addEventListener('touchmove', onMove, passive)
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onCancel)
    return () => {
      delete root.dataset.installed
      document.removeEventListener('input', onInput)
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onCancel)
    }
  }, [])

  const ready = pull >= TRIGGER
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center"
      style={{
        transform: `translateY(calc(${pull}px - 3rem + ${pull > 0 ? 'env(safe-area-inset-top)' : '0px'}))`,
        opacity: Math.min(1, pull / 32),
        transition: phase === 'pulling' ? 'none' : 'transform 0.25s ease, opacity 0.25s ease',
      }}
    >
      {phase === 'offline' ? (
        <p className="rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-[#121418] shadow-lg ring-1 ring-black/5">Sin conexión. Prueba otra vez.</p>
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#121418] shadow-lg ring-1 ring-black/5">
          <svg
            className={`h-5 w-5 ${phase === 'refreshing' ? 'animate-spin' : ''}`}
            style={phase === 'refreshing' ? undefined : { transform: `rotate(${pull * 3}deg)`, opacity: ready ? 1 : 0.45 }}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M20 12a8 8 0 1 1-2.6-5.9" />
            <path d="M20.5 3v4.5H16" />
          </svg>
          {phase === 'refreshing' && <span className="sr-only">Refrescando</span>}
        </span>
      )}
    </div>
  )
}
