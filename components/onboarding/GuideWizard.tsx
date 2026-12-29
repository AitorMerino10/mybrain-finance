'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { remainingText, type GuideStepId } from '@/lib/onboarding'
import GuideProgressBar from './GuideProgressBar'
import { AnalyticsStep } from './GuideAnalyticsStep'
import { BudgetStep } from './GuideBudgetStep'
import { ExpenseStep, TagStep } from './GuideDataSteps'
import { InstallStep, ShortcutStep, WidgetStep } from './GuidePhoneSteps'
import { VerticalsStep } from './GuideVerticalsStep'
import { TourButton } from './Tour'
import { Footer, type StepProps } from './guide-ui'
import { LessonBody, LESSONS } from './lessons'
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

/** Pasos con pocos campos: en ordenador no se estiran a todo lo ancho */
const NARROW: GuideStepId[] = ['tag', 'gasto']

/** Se hacen fuera de la app: al repasarlos hacen falta otra vez las instrucciones */
const ON_PHONE: GuideStepId[] = ['instalar', 'widget', 'atajo']

/** `review`: se ha abierto un tema desde Ayuda, y se vuelve allí */
export default function GuideWizard({ idFamily, idUser, initial = null, review = false }: { idFamily: string; idUser: string; initial?: GuideStepId | null; review?: boolean }) {
  const router = useRouter()
  const guide = useGuide(idFamily, idUser)
  const { ready, steps, remaining, next, progress } = guide
  /** Paso que está mirando si no es el que toca */
  const [viewing, setViewing] = useState<GuideStepId | null>(initial)
  const scrollRef = useRef<HTMLDivElement>(null)
  const home = `/?family=${idFamily}`
  const help = `/help?family=${idFamily}`

  const step = steps.find((item) => item.id === viewing) ?? steps.find((item) => item.id === next?.id) ?? null
  const index = step ? steps.indexOf(step) : steps.length
  const Body = step ? STEP[step.id] : null
  const learning = step !== null && (step.done || (review && (step.id === 'analitica' || ON_PHONE.includes(step.id))))

  useEffect(() => {
    if (ready && remaining === 0 && !progress?.finished) guide.finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, remaining, progress?.finished])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [step?.id])

  /** Al repasar pasos hechos se avanza de uno en uno; si no, al siguiente pendiente */
  const following = steps[index + 1]
  const forward = () => {
    if (review) {
      if (following) setViewing(following.id)
      else router.push(help)
      return
    }
    setViewing(viewing && following && (following.done || following.skipped) ? following.id : null)
  }

  const stepProps: StepProps = {
    idFamily,
    idUser,
    android: guide.android,
    onSaved: async () => {
      const facts = await guide.refresh()
      if (facts && !review) setViewing(null)
      return facts
    },
    onConfirm: () => {
      if (step) guide.markDone(step.id)
      if (!review) setViewing(null)
    },
    onSkip: () => {
      if (review) return router.push(help)
      if (step) guide.skip(step.id)
      setViewing(null)
    },
  }
  const reviewFooter = (
    <Footer
      label={!review ? 'Siguiente' : following ? `Siguiente: ${LESSONS[following.id].title}` : 'Volver a Ayuda'}
      onClick={forward}
      onSkip={review && following ? () => router.push(help) : undefined}
      skipLabel="Volver a Ayuda"
    />
  )

  return (
    <div className="fixed inset-0 z-50 bg-white lg:bg-gray-100 lg:p-8">
    <div className="mx-auto flex h-full flex-col bg-white lg:max-w-6xl lg:overflow-hidden lg:rounded-3xl lg:shadow-xl">
      <header className="mx-auto w-full max-w-lg px-4 pb-3 lg:max-w-none lg:px-10 lg:pb-4 lg:pt-5 pt-[calc(env(safe-area-inset-top)+8px)]">
        <div className="flex h-11 items-center justify-between">
          <button
            type="button"
            onClick={() => setViewing(steps[index - 1].id)}
            aria-label="Paso anterior"
            className={`-ml-2 flex h-11 w-11 items-center justify-center text-xl text-gray-500 ${!ready || index === 0 ? 'invisible' : ''}`}
          >
            ←
          </button>
          <p className="px-1 text-center text-[13px] font-semibold lg:text-base leading-tight text-gray-700" aria-live="polite">
            {!ready ? '' : review ? 'Ayuda' : remaining === 0 ? 'Todo hecho' : remainingText(remaining)}
          </p>
          <Link href={review ? help : home} aria-label={review ? 'Volver a Ayuda' : 'Salir de la guía'} className="-mr-2 flex h-11 w-11 items-center justify-center text-lg text-gray-500">
            ✕
          </Link>
        </div>
        {!review && <GuideProgressBar total={steps.length} completed={ready ? steps.length - remaining : 0} />}
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pt-3 lg:max-w-none lg:px-10 lg:pb-3 lg:pt-6">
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
            <div key={step.id} className={`flex w-full flex-1 flex-col ${NARROW.includes(step.id) ? 'lg:mx-auto lg:max-w-2xl' : ''} motion-safe:animate-[section-text-in_.25s_ease-out]`}>
              <h1 className="text-2xl font-bold lg:text-3xl text-gray-900">
                <span aria-hidden>{step.emoji}</span> {learning ? LESSONS[step.id].title : step.title}
              </h1>
              {learning ? (
                <>
                  <p className="mb-5 mt-1 text-gray-600 lg:text-lg">{LESSONS[step.id].intro}</p>
                  <LessonBody id={step.id} idFamily={idFamily} />
                  {ON_PHONE.includes(step.id) ? (
                    <>
                      {LESSONS[step.id].points.length > 0 && <h2 className="mb-3 mt-3 text-xl font-bold text-gray-900">Cómo ponerlo</h2>}
                      <Body {...stepProps} footer={reviewFooter} />
                    </>
                  ) : (
                    reviewFooter
                  )}
                </>
              ) : (
                <>
                  <p className="mb-5 mt-1 text-gray-600 lg:text-lg">{step.text}</p>
                  <Body {...stepProps} />
                </>
              )}
            </div>
          ) : (
            <div className="flex w-full flex-1 flex-col justify-center lg:mx-auto lg:max-w-2xl pb-[calc(env(safe-area-inset-bottom)+16px)]">
              <div className="text-center">
                <p className="text-6xl" aria-hidden>
                  🎉
                </p>
                <h1 className="mt-4 text-3xl font-bold text-gray-900">¡Todo listo!</h1>
                {steps.some((item) => item.skipped) && <p className="mt-2 text-gray-600">Lo que has omitido sigue en Configuración → Ayuda.</p>}
              </div>
              <TourButton idFamily={idFamily} className="mt-8 min-h-[52px] w-full rounded-2xl bg-[#0d9488] font-semibold text-white" />
              <Link href={home} className="mt-1 flex min-h-[48px] w-full items-center justify-center font-semibold text-[#0d9488]">
                Ir a Inicio
              </Link>
              <h2 className="mb-2 mt-6 font-semibold text-gray-900">Para cambiarlo o repasarlo cuando quieras</h2>
              <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200">
                {[
                  { emoji: '🗂️', title: 'Verticales y subverticales', where: 'Configuración › Verticales', href: `/settings?family=${idFamily}&section=verticales` },
                  { emoji: '📖', title: 'Presupuestos y partidas', where: 'Configuración › Presupuestos, con calculadora', href: `/budgets?family=${idFamily}` },
                  { emoji: '📊', title: 'Tus gastos ya apuntados', where: 'Analítica › Detalle', href: `/analytics?family=${idFamily}` },
                  { emoji: '❓', title: 'Repasar cualquier paso', where: 'Configuración › Ayuda, también el widget y el atajo', href: help },
                ].map((item) => (
                  <li key={item.title}>
                    <Link href={item.href} className="flex min-h-[64px] items-center gap-3 px-4 py-2">
                      <span className="text-2xl" aria-hidden>
                        {item.emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-gray-900">{item.title}</span>
                        <span className="block text-sm text-gray-500">{item.where}</span>
                      </span>
                      <span aria-hidden className="text-gray-400">
                        ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  )
}
