'use client'

import { createContext, useCallback, useContext, useSyncExternalStore } from 'react'

/**
 * Si el modo oculto está puesto en este dispositivo. Se guarda en dos sitios:
 * - localStorage, para que cambie al momento y en todas las pestañas;
 * - una cookie que pone el servidor, para que la página ya llegue oculta y no se vean los importes ni un instante.
 */
const KEY = 'mybrain-inv-hidden'
const EVENT = 'mybrain-inv-hidden'
// Por si el navegador no deja usar localStorage: dura lo que la visita.
let memory: string | null = null

const read = () => {
  try {
    return localStorage.getItem(KEY) ?? memory
  } catch {
    return memory
  }
}

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(EVENT, cb)
  }
}

export function setHidden(hidden: boolean) {
  memory = hidden ? '1' : '0'
  try {
    localStorage.setItem(KEY, memory)
  } catch {
    // sin almacenamiento local: queda la cookie
  }
  window.dispatchEvent(new Event(EVENT))
  fetch('/api/mybrain/inversiones/oculto', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hidden }),
    keepalive: true,
  }).catch(() => {})
}

/** `initial` es lo que decía la cookie al pintar la página en el servidor. */
export function useHiddenState(initial: boolean) {
  const snapshot = useCallback(() => {
    const v = read()
    return v == null ? initial : v === '1'
  }, [initial])
  return useSyncExternalStore(subscribe, snapshot, () => initial)
}

const HiddenContext = createContext(false)
export const HiddenProvider = HiddenContext.Provider
/** true: no se puede enseñar ningún importe ni nº de títulos, solo porcentajes e índices. */
export const useHidden = () => useContext(HiddenContext)
