'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getFashionData } from '@/lib/fashion/data'
import type { FashionData } from '@/lib/fashion/types'
import { supabase } from '@/lib/supabase'

const ReloadContext = createContext<() => void>(() => {})
export const ReloadProvider = ReloadContext.Provider

/** Vuelve a leer los datos después de guardar algo. */
export const useReload = () => useContext(ReloadContext)

/** Next guarda la página unos segundos: si se vuelve justo después de un cambio, hay que releer. */
const PAGE_CACHE_MS = 60_000
let changedAt = 0

/**
 * Datos de la sección, que se releen desde el navegador. No se usa router.refresh() porque con
 * app/loading.tsx Next 14 vuelve a montar toda la página y se pierde lo que hubiera abierto o a medio escribir.
 */
export function useFashionData(initial: FashionData, ownerId: string, viewerId: string) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const last = useRef(0)

  useEffect(() => setData(initial), [initial])

  const load = useCallback(async () => {
    const turn = ++last.current
    try {
      const next = await getFashionData(supabase as unknown as SupabaseClient, ownerId, viewerId)
      if (turn === last.current) setData(next)
    } catch {
      router.refresh()
    }
  }, [ownerId, viewerId, router])

  useEffect(() => {
    if (Date.now() - changedAt < PAGE_CACHE_MS) load()
  }, [load])

  const reload = useCallback(() => {
    changedAt = Date.now()
    load()
  }, [load])

  return { data, reload }
}
