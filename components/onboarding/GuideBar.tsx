'use client'

import Link from 'next/link'
import { remainingText } from '@/lib/onboarding'
import GuideProgressBar from './GuideProgressBar'
import { useGuide } from './useGuide'

/** Acceso a la guía: en Inicio desaparece al terminarla u ocultarla; en Ayuda está siempre. */
export default function GuideBar({ idFamily, idUser, always = false }: { idFamily: string; idUser: string; always?: boolean }) {
  const { ready, progress, steps, remaining, dismiss } = useGuide(idFamily, idUser)
  if (!always && (!ready || !progress || progress.dismissed || progress.finished || remaining === 0)) return null

  const completed = ready ? steps.length - remaining : 0
  return (
    <section aria-label="Guía de primeros pasos" className="mb-4 flex items-center gap-3 rounded-2xl border border-[#90EBD6]/60 bg-[#90EBD6]/15 p-4">
      <div className="min-w-0 flex-1">
        <p className="mb-2 font-semibold text-gray-900">{!ready ? 'Primeros pasos' : remaining === 0 ? 'Primeros pasos hechos' : remainingText(remaining)}</p>
        <GuideProgressBar total={steps.length} completed={completed} />
      </div>
      <Link
        href={`/guia?family=${idFamily}`}
        className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700"
      >
        {!ready || (completed > 0 && remaining > 0) ? 'Seguir' : remaining === 0 ? 'Repasar' : 'Empezar'}
      </Link>
      {!always && (
        <button type="button" onClick={dismiss} aria-label="Ocultar la guía" className="-mr-2 flex h-11 w-8 shrink-0 items-center justify-center text-gray-400 hover:text-gray-700">
          ✕
        </button>
      )}
    </section>
  )
}
