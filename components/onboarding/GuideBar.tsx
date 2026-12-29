'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { guideStep, remainingText, type GuideStepId } from '@/lib/onboarding'
import { useGuide } from './useGuide'

/**
 * Acompaña fuera de la guía: en Inicio recuerda cuántos pasos quedan, en la pantalla de cada paso dice qué hacer
 * y, al completarlo, lo celebra y lleva al siguiente.
 */
export default function GuideBar({ idFamily, idUser }: { idFamily: string; idUser: string }) {
  const guide = useGuide(idFamily, idUser)
  const pathname = usePathname()
  const [celebrating, setCelebrating] = useState<GuideStepId | null>(null)

  const { ready, progress, steps, remaining, next, setActive, finish } = guide
  const activeId = progress?.active ?? null
  const active = activeId ? steps.find((step) => step.id === activeId) : undefined
  const activeDone = ready && active?.done === true
  const guideUrl = `/help?family=${idFamily}#primeros-pasos`

  useEffect(() => {
    if (!activeDone || !activeId) return
    setCelebrating(activeId)
    setActive(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDone, activeId])

  useEffect(() => {
    if (ready && remaining === 0 && !progress?.finished) finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, remaining, progress?.finished])

  // Quien ya tiene gastos completos y entra en Analítica no necesita que se la enseñen
  const analyticsSeen = ready && pathname === '/analytics' && activeId !== 'analitica' && guide.facts?.gasto === true && next?.id === 'analitica'
  useEffect(() => {
    if (analyticsSeen) guide.markDone('analitica')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analyticsSeen])

  if (!ready || !progress) return null

  if (celebrating) {
    return (
      <div
        role="status"
        className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+80px)] z-[45] mx-auto max-w-md rounded-2xl bg-slate-900 p-4 text-white shadow-2xl motion-safe:animate-[section-text-in_.25s_ease-out] lg:bottom-6"
      >
        <p className="font-semibold">
          <span aria-hidden>{remaining === 0 ? '🎉' : '✅'}</span> {guideStep(celebrating).doneText}
        </p>
        <p className="mt-0.5 text-sm text-white/70">{remaining === 0 ? 'Has terminado la guía. MyBrain está listo.' : `${remainingText(remaining)} para dejarlo todo listo.`}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => setCelebrating(null)} className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-white/70 hover:bg-white/10">
            {remaining === 0 ? 'Cerrar' : 'Seguir aquí'}
          </button>
          {next && (
            <Link href={guideUrl} className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#90EBD6] px-4 text-sm font-semibold text-slate-900 hover:bg-[#7DD3C1]">
              Siguiente paso →
            </Link>
          )}
        </div>
      </div>
    )
  }

  if (active && !active.done && active.path?.split('?')[0] === pathname) {
    const number = steps.indexOf(active) + 1
    return (
      <section aria-label="Guía de primeros pasos" className="mb-4 rounded-2xl border border-[#0d9488]/30 bg-[#90EBD6]/15 p-4">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0d9488]">
          <span>
            Paso {number} de {steps.length}
          </span>
          <span>{remainingText(remaining)}</span>
        </div>
        <p className="mt-1 font-semibold text-gray-900">
          <span aria-hidden>{active.emoji}</span> {active.title}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-gray-700">{active.hint}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          {active.id === 'analitica' && (
            <button type="button" onClick={() => guide.markDone('analitica')} className="mr-1 min-h-[44px] rounded-xl bg-[#0d9488] px-4 text-sm font-semibold text-white hover:bg-teal-700">
              Ya la he visto
            </button>
          )}
          <Link href={guideUrl} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#0d9488] hover:underline">
            Ver la guía
          </Link>
          <button type="button" onClick={() => setActive(null)} className="min-h-[44px] text-sm font-medium text-gray-500 hover:underline">
            Ocultar
          </button>
        </div>
      </section>
    )
  }

  if (pathname !== '/' || progress.dismissed || progress.finished || !next) return null

  const completed = steps.length - remaining
  return (
    <section
      aria-label="Guía de primeros pasos"
      className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#90EBD6]/50 bg-gradient-to-r from-[#90EBD6]/20 to-[#7DD3C1]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-900">{completed === 0 ? `Empieza aquí: ${steps.length} pasos y listo` : `${remainingText(remaining)} para dejarlo listo`}</p>
        <GuideProgressBar total={steps.length} completed={completed} />
        <p className="text-sm text-gray-600">
          Ahora toca: <span aria-hidden>{next.emoji}</span> {next.title}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={guide.dismiss} className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-gray-500 hover:bg-white/60">
          Ahora no
        </button>
        <Link
          href={guideUrl}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 sm:flex-none"
        >
          {completed === 0 ? 'Empezar' : 'Continuar'} →
        </Link>
      </div>
    </section>
  )
}

export function GuideProgressBar({ total, completed }: { total: number; completed: number }) {
  return (
    <div role="progressbar" aria-label="Pasos completados" aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed} className="my-2 flex gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={`h-2 flex-1 rounded-full transition-colors duration-500 ${index < completed ? 'bg-[#0d9488]' : 'bg-gray-200'}`} />
      ))}
    </div>
  )
}
