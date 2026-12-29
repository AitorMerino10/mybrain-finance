'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { remainingText, type GuideStepId } from '@/lib/onboarding'
import GuideProgressBar from './GuideProgressBar'
import { AnalyticsStep } from './GuideAnalyticsStep'
import { BudgetStep } from './GuideBudgetStep'
import { ExpenseStep, TagStep } from './GuideDataSteps'
import { InstallStep, ShortcutStep, WidgetStep } from './GuidePhoneSteps'
import { VerticalsStep } from './GuideVerticalsStep'
import { Footer, type StepProps } from './guide-ui'
import { useGuide } from './useGuide'

const STEP: Record<GuideStepId, (props: StepProps) => JSX.Element> = {
  verticales: VerticalsStep,
  presupuesto: BudgetStep,
  tag: TagStep,
  gasto: ExpenseStep,
  analitica: AnalyticsStep,
  instalar: InstallStep,
  widget: WidgetStep,
  atajo: ShortcutStep,
}

export default function GuideWizard({ idFamily, idUser }: { idFamily: string; idUser: string }) {
  const guide = useGuide(idFamily, idUser)
  const { ready, steps, remaining, next, progress } = guide
  /** Paso que está mirando si no es el que toca */
  const [viewing, setViewing] = useState<GuideStepId | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const home = `/?family=${idFamily}`

  const step = steps.find((item) => item.id === viewing) ?? steps.find((item) => item.id === next?.id) ?? null
  const index = step ? steps.indexOf(step) : steps.length
  const Body = step ? STEP[step.id] : null

  useEffect(() => {
    if (ready && remaining === 0 && !progress?.finished) guide.finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, remaining, progress?.finished])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [step?.id])

  /** Al repasar pasos hechos se avanza de uno en uno; si no, al siguiente pendiente */
  const forward = () => {
    const following = steps[index + 1]
    setViewing(viewing && following && (following.done || following.skipped) ? following.id : null)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      <header className="mx-auto w-full max-w-lg px-4 pb-3 pt-[calc(env(safe-area-inset-top)+8px)]">
        <div className="flex h-11 items-center justify-between">
          <button
            type="button"
            onClick={() => setViewing(steps[index - 1].id)}
            aria-label="Paso anterior"
            className={`-ml-2 flex h-11 w-11 items-center justify-center text-xl text-gray-500 ${!ready || index === 0 ? 'invisible' : ''}`}
          >
            ←
          </button>
          <p className="px-1 text-center text-[13px] font-semibold leading-tight text-gray-700" aria-live="polite">
            {!ready ? '' : remaining === 0 ? 'Todo hecho' : remainingText(remaining)}
          </p>
          <Link href={home} aria-label="Salir de la guía" className="-mr-2 flex h-11 w-11 items-center justify-center text-lg text-gray-500">
            ✕
          </Link>
        </div>
        <GuideProgressBar total={steps.length} completed={ready ? steps.length - remaining : 0} />
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pt-3">
          {!ready ? (
            guide.error ? (
              <div className="py-16 text-center">
                <p className="text-gray-700">No se ha podido cargar la guía.</p>
                <button type="button" onClick={guide.refresh} className="mt-3 min-h-[44px] rounded-xl border border-gray-200 px-5 font-semibold text-gray-700">
                  Reintentar
                </button>
              </div>
            ) : (
              <p className="py-16 text-center text-gray-500">Cargando…</p>
            )
          ) : step && Body ? (
            <div key={step.id} className="flex flex-1 flex-col motion-safe:animate-[section-text-in_.25s_ease-out]">
              <h1 className="text-2xl font-bold text-gray-900">
                <span aria-hidden>{step.emoji}</span> {step.title}
              </h1>
              {step.done && step.id !== 'analitica' ? (
                <>
                  <p className="mt-6 flex items-center gap-3 rounded-2xl bg-[#90EBD6]/20 p-4 font-semibold text-gray-900">
                    <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0d9488] text-white">
                      ✓
                    </span>
                    Este ya lo tienes
                  </p>
                  <Footer label="Siguiente" onClick={forward} />
                </>
              ) : (
                <>
                  <p className="mb-5 mt-1 text-gray-600">{step.text}</p>
                  <Body
                    idFamily={idFamily}
                    idUser={idUser}
                    android={guide.android}
                    onSaved={async () => {
                      const facts = await guide.refresh()
                      if (facts) setViewing(null)
                      return facts
                    }}
                    onConfirm={() => {
                      guide.markDone(step.id)
                      setViewing(null)
                    }}
                    onSkip={() => {
                      guide.skip(step.id)
                      setViewing(null)
                    }}
                  />
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center pb-16 text-center">
              <p className="text-6xl" aria-hidden>
                🎉
              </p>
              <h1 className="mt-4 text-3xl font-bold text-gray-900">¡Todo listo!</h1>
              {steps.some((item) => item.skipped) && <p className="mt-2 text-gray-600">Lo que has omitido sigue en Configuración → Ayuda.</p>}
              <Link href={home} className="mt-8 flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#0d9488] font-semibold text-white">
                Ir a Inicio
              </Link>
              <Link href={`/analytics?family=${idFamily}`} className="mt-2 flex min-h-[48px] w-full items-center justify-center font-semibold text-[#0d9488]">
                Ver mi analítica
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
