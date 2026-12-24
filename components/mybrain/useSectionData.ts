'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type Refresher = { refresh: () => void | Promise<void> }

const RefreshContext = createContext<Refresher | null>(null)
export const SectionRefreshProvider = RefreshContext.Provider

/** Vuelve a leer los datos de la sección después de guardar algo, sin pasar por la pantalla de carga. */
export function useSectionRefresh(): Refresher {
  const router = useRouter()
  return useContext(RefreshContext) ?? router
}

/** Next guarda la página unos segundos: si se vuelve justo después de un cambio, hay que releer. */
const PAGE_CACHE_MS = 60_000
const changedAt = new Map<string, number>()

/**
 * Datos de una sección, que se releen desde el navegador. No se usa router.refresh() porque con
 * loading.tsx Next 14 enseña la pantalla de carga y vuelve a montar toda la página.
 * `key` identifica la sección y a la persona; `fetcher` puede cambiar en cada render.
 */
export function useSectionData<T>(initial: T, key: string, fetcher: () => Promise<T>) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const last = useRef(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => setData(initial), [initial])

  const load = useCallback(async () => {
    const turn = ++last.current
    try {
      const next = await fetcherRef.current()
      if (turn === last.current) setData(next)
    } catch (error) {
      console.error('No se han podido releer los datos, se recarga la página:', error)
      if (turn === last.current) router.refresh()
    }
  }, [router])

  useEffect(() => {
    if (Date.now() - (changedAt.get(key) ?? 0) < PAGE_CACHE_MS) load()
  }, [key, load])

  const refresher = useMemo<Refresher>(
    () => ({
      refresh: () => {
        changedAt.set(key, Date.now())
        return load()
      },
    }),
    [key, load]
  )

  return { data, refresher }
}
