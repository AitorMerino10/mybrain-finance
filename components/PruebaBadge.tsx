'use client'

import { usePathname } from 'next/navigation'
import { installPrueba, resetPrueba } from '@/lib/prueba/motor'

installPrueba()

/** Recuerda que es la versión de prueba y permite volver a empezar. */
export default function PruebaBadge() {
  // En la guía taparía los botones de abajo
  const pathname = usePathname()
  if (pathname === '/guia') return null
  return (
    <button
      type="button"
      onClick={() => {
        if (!window.confirm('¿Volver a empezar con los ejemplos? Se borra lo que hayas creado en esta versión de prueba.')) return
        resetPrueba()
        indexedDB.deleteDatabase('mybrain-prueba')
        window.location.href = '/mybrain/gastro'
      }}
      className={
        pathname.startsWith('/mybrain')
          ? 'fixed right-3 top-[calc(env(safe-area-inset-top)+16px)] z-[45] min-h-[32px] rounded-full bg-amber-300 px-3 text-xs font-semibold text-amber-950'
          : 'fixed bottom-[calc(env(safe-area-inset-bottom)+156px)] left-3 z-40 min-h-[36px] rounded-full bg-amber-300 px-3 text-xs font-semibold text-amber-950 shadow-lg lg:bottom-4 lg:left-auto lg:right-4'
      }
    >
      Prueba · Reiniciar
    </button>
  )
}
