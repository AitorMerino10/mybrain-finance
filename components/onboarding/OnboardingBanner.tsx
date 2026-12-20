'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { readOnboardingState, writeOnboardingState } from './onboarding-storage'

/** Aviso en Inicio para quien aún no ha hecho la guía de primeros pasos. Se oculta al terminarla o al descartarlo. */
export default function OnboardingBanner({ idFamily }: { idFamily: string }) {
  const [visible, setVisible] = useState(false)
  const [doneCount, setDoneCount] = useState(0)

  useEffect(() => {
    const state = readOnboardingState()
    setVisible(!state.dismissed)
    setDoneCount(state.done.length)
  }, [])

  if (!visible) return null

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#90EBD6]/50 bg-gradient-to-r from-[#90EBD6]/20 to-[#7DD3C1]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="text-2xl" aria-hidden>
          🧭
        </span>
        <div>
          <p className="text-sm font-semibold text-gray-900">{doneCount > 0 ? 'Termina de configurar MyBrain' : 'Configura MyBrain en 5 minutos'}</p>
          <p className="text-sm text-gray-600">Instala la app, conecta los pagos del móvil y entiende los presupuestos, paso a paso.</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => {
            writeOnboardingState({ dismissed: true })
            setVisible(false)
          }}
          className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-gray-500 hover:bg-white/60"
        >
          Ahora no
        </button>
        <Link
          href={`/help?family=${idFamily}#primeros-pasos`}
          className="inline-flex min-h-[44px] items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700"
        >
          {doneCount > 0 ? 'Continuar' : 'Empezar guía'} →
        </Link>
      </div>
    </div>
  )
}
