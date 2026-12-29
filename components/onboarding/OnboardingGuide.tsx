'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { createTag } from '@/lib/tags'
import { guideHref, remainingText, type GuideStepId } from '@/lib/onboarding'
import { GuideProgressBar } from './GuideBar'
import { InstallVisual, NumberedList, ShortcutVisual, Tip, WidgetVisual, type Platform } from './GuideVisuals'
import { useGuide } from './useGuide'

/** Botón de cada paso que se hace en otra pantalla */
const ACTION: Partial<Record<GuideStepId, string>> = {
  verticales: 'Crear mis verticales',
  presupuesto: 'Crear mi presupuesto',
  gasto: 'Apuntar un gasto',
  analitica: 'Abrir Analítica',
  widget: 'Crear mi widget',
  atajo: 'Crear mi atajo',
}

/** Pasos que no siempre se pueden comprobar: se confirman a mano */
const CONFIRM: Partial<Record<GuideStepId, string>> = {
  instalar: 'Ya la tengo instalada',
  widget: 'Ya lo tengo puesto',
  atajo: 'Ya lo tengo hecho',
}

export default function OnboardingGuide({ idFamily, idUser }: { idFamily: string; idUser: string }) {
  const router = useRouter()
  const guide = useGuide(idFamily, idUser)
  const { ready, steps, remaining, next, progress } = guide
  const [opened, setOpened] = useState<GuideStepId | 'none' | null>(null)
  const topRef = useRef<HTMLElement>(null)
  const openId = opened ?? next?.id ?? null
  const completed = steps.length - remaining

  // Ha vuelto con el paso ya hecho: deja de estar en curso
  const activeDone = ready && steps.some((step) => step.id === progress?.active && step.done)
  useEffect(() => {
    if (activeDone) guide.setActive(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDone])

  useEffect(() => {
    if (ready && remaining === 0 && !progress?.finished) guide.finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, remaining, progress?.finished])

  // Al completar un paso aquí mismo se abre el siguiente
  const nextId = next?.id
  useEffect(() => setOpened(null), [nextId])

  if (!ready) {
    return (
      <section id="primeros-pasos" className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm" aria-busy={!guide.error}>
        {guide.error ? (
          <>
            <p className="text-sm text-gray-700">No se ha podido comprobar qué pasos tienes hechos.</p>
            <button type="button" onClick={guide.refresh} className="mt-3 min-h-[44px] rounded-xl border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50">
              Reintentar
            </button>
          </>
        ) : (
          <p className="text-sm text-gray-500">Comprobando qué pasos tienes hechos…</p>
        )}
      </section>
    )
  }

  const start = (id: GuideStepId, path: string, done: boolean) => {
    if (!done) guide.setActive(id)
    router.push(guideHref(path, idFamily))
  }

  return (
    <section ref={topRef} id="primeros-pasos" className="scroll-mt-24 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="border-b border-gray-100 p-4 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0d9488]">Primeros pasos</p>
        <h2 className="mt-1 text-xl font-bold text-gray-900 sm:text-2xl" aria-live="polite">
          {remaining === 0 ? '🎉 ¡Todo listo!' : remainingText(remaining)}
        </h2>
        <GuideProgressBar total={steps.length} completed={completed} />
        <p className="text-sm text-gray-600">
          {remaining === 0
            ? 'Has terminado la guía. Puedes volver aquí cuando quieras.'
            : completed === 0
              ? 'Haz cada paso de verdad: se marca solo al completarlo y te llevamos al siguiente.'
              : `Llevas ${completed} de ${steps.length}. Puedes parar y seguir otro día.`}
        </p>
        {remaining === 0 && (
          <Link href={`/?family=${idFamily}`} className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-[#0d9488] px-5 text-sm font-semibold text-white hover:bg-teal-700">
            Ir a Inicio →
          </Link>
        )}
      </div>

      <ol className="divide-y divide-gray-100">
        {steps.map((step, index) => {
          const open = openId === step.id
          const settled = step.done || step.skipped
          const isNext = next?.id === step.id
          return (
            <li key={step.id} className={open ? 'bg-[#90EBD6]/5' : undefined}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpened(open ? 'none' : step.id)}
                className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left sm:px-6"
              >
                <span
                  aria-hidden
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    step.done ? 'bg-[#0d9488] text-white' : isNext ? 'bg-slate-900 text-white' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {step.done ? '✓' : step.skipped ? '–' : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-semibold leading-tight ${settled ? 'text-gray-500' : 'text-gray-900'}`}>{step.title}</span>
                  {(settled || isNext) && (
                    <span className={`block text-xs ${isNext ? 'font-semibold text-[#0d9488]' : 'text-gray-500'}`}>{step.done ? 'Hecho' : step.skipped ? 'Omitido' : 'Ahora toca este'}</span>
                  )}
                </span>
                <span aria-hidden className="text-xl">
                  {step.emoji}
                </span>
              </button>

              {open && (
                <div className="space-y-4 px-4 pb-5 sm:px-6 sm:pl-[72px]">
                  <StepBody id={step.id} idFamily={idFamily} android={guide.android} done={step.done} missingData={guide.facts?.anyExpense === true} />
                  <div className="flex flex-wrap items-center gap-2">
                    {step.path && (
                      <button
                        type="button"
                        onClick={() => start(step.id, step.path!, step.done)}
                        className={`min-h-[48px] w-full rounded-xl px-5 text-sm font-semibold sm:w-auto ${
                          step.done ? 'border border-gray-200 text-gray-700 hover:bg-gray-50' : 'bg-[#0d9488] text-white shadow-sm hover:bg-teal-700'
                        }`}
                      >
                        {step.done ? 'Abrir' : ACTION[step.id]} →
                      </button>
                    )}
                    {!settled && CONFIRM[step.id] && (
                      <button
                        type="button"
                        onClick={() => guide.markDone(step.id)}
                        className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
                          step.path ? 'border border-gray-200 text-gray-700 hover:bg-gray-50' : 'w-full bg-[#0d9488] text-white hover:bg-teal-700 sm:w-auto'
                        }`}
                      >
                        {CONFIRM[step.id]}
                      </button>
                    )}
                    {!settled && (
                      <button type="button" onClick={() => guide.skip(step.id)} className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-gray-500 hover:bg-gray-100">
                        Omitir
                      </button>
                    )}
                    {(step.skipped || (step.done && !step.checked)) && (
                      <button type="button" onClick={() => guide.undo(step.id)} className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-gray-500 hover:bg-gray-100">
                        Volver a ponerlo como pendiente
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <Glossary />
    </section>
  )
}

/* ---------- Qué es y cómo se hace cada paso ---------- */

const Intro = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-gray-700">{children}</p>

function StepBody({ id, idFamily, android, done, missingData }: { id: GuideStepId; idFamily: string; android: boolean; done: boolean; missingData: boolean }) {
  switch (id) {
    case 'verticales':
      return (
        <>
          <Intro>
            Una <strong>vertical</strong> es el tema del gasto y la <strong>subvertical</strong>, el detalle: <span className="whitespace-nowrap">🍽️ Ocio › Comer fuera</span>. Cada gasto que apuntes va a una.
          </Intro>
          <Intro>Te sugerimos las más habituales: quédate con las que te sirvan y añade las tuyas.</Intro>
        </>
      )
    case 'presupuesto':
      return (
        <>
          <Intro>
            Decide cuánto quieres gastar en cada <strong>partida</strong>: Fijo, Necesario, Vida y Viajes. Tus verticales ya vienen relacionadas, así que cada gasto se descuenta de la suya.
          </Intro>
          <Intro>No hace falta clavarlo: pon un importe aproximado y ajústalo cuando veas un mes real.</Intro>
        </>
      )
    case 'tag':
      return (
        <>
          <Intro>
            Una <strong>tag</strong> junta gastos de verticales distintas. Con «Viaje a Roma» sumas el vuelo, las cenas y las entradas, y ves cuánto costó todo.
          </Intro>
          {!done && <TagForm idFamily={idFamily} />}
        </>
      )
    case 'gasto':
      return (
        <>
          <Intro>Apunta algo que hayas pagado hoy. Para completar el paso, el gasto tiene que llevar tres cosas:</Intro>
          <NumberedList
            items={[
              <>
                <strong>Vertical y subvertical</strong>, para saber en qué se fue.
              </>,
              <>
                <strong>Partida</strong>, para descontarlo del presupuesto. Suele salir ya elegida.
              </>,
              <>
                <strong>Tag</strong>: elige la que creaste en el paso anterior.
              </>,
            ]}
          />
          {!done && missingData && <Tip tone="amber">Ya tienes gastos apuntados, pero ninguno lleva las tres cosas a la vez. Apunta uno nuevo o edita uno que tengas.</Tip>}
        </>
      )
    case 'analitica':
      return <Intro>Aquí se ve para qué sirve apuntarlo todo: en qué se va el dinero, cómo vas con cada partida y cuánto suma cada tag.</Intro>
    case 'instalar':
      return <InstallBody android={android} />
    case 'widget':
      return (
        <>
          <Intro>Mira cuánto te queda del mes sin abrir la app. Funciona en iPhone con Scriptable, una app gratuita.</Intro>
          <WidgetVisual />
          <NumberedList
            items={[
              <>
                Instala <strong>Scriptable</strong> desde la App Store.
              </>,
              <>
                Pulsa «Crear mi widget», crea la clave y toca <strong>Copiar script para Scriptable</strong>. Solo se puede copiar en ese momento.
              </>,
              <>
                En Scriptable pulsa <strong>+</strong>, pega el script, llámalo <strong>MyBrain</strong> y pulsa ▶︎ para probarlo.
              </>,
              <>
                Mantén pulsada la pantalla de inicio o la de bloqueo, añade un widget de <strong>Scriptable</strong> y elige el script <strong>MyBrain</strong>.
              </>,
            ]}
          />
        </>
      )
    case 'atajo':
      return (
        <>
          <Intro>Cada vez que pagues con Apple Pay, el gasto llega solo a MyBrain y tú solo lo completas. No funciona con la tarjeta física.</Intro>
          <ShortcutVisual />
          <NumberedList
            items={[
              <>
                Pulsa «Crear mi atajo» y después <strong>Crear clave</strong>. Cópiala: solo se muestra una vez.
              </>,
              <>
                En el iPhone abre <strong>Atajos → Automatización → +</strong>, elige <strong>Transacción</strong>, marca tus tarjetas y <strong>Ejecutar inmediatamente</strong>.
              </>,
              <>
                Crea un atajo con <strong>Obtener ubicación actual</strong> y <strong>Obtener contenido de URL</strong>. En la pantalla tienes cada dato con su botón de copiar.
              </>,
              <>Haz un pago pequeño para probar: aparecerá en Inicio como pendiente de completar.</>,
            ]}
          />
        </>
      )
  }
}

function TagForm({ idFamily }: { idFamily: string }) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim() || saving) return
    setSaving(true)
    setError(null)
    try {
      await createTag(supabase, { ds_tag: name.trim(), id_family: idFamily })
      // Se queda en «Creando…» hasta que la guía lo comprueba y pasa al siguiente paso
    } catch {
      setError('No se pudo crear la tag. Inténtalo de nuevo.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm">
      <div className="flex flex-wrap gap-2">
        {['Viaje de verano', 'Boda', 'Reforma', 'Cumpleaños'].map((idea) => (
          <button
            key={idea}
            type="button"
            disabled={saving}
            onClick={() => setName(idea)}
            className={`min-h-[40px] rounded-full border px-3 text-sm ${name === idea ? 'border-[#0d9488] bg-[#90EBD6]/30 font-semibold text-gray-900' : 'border-gray-200 text-gray-600'}`}
          >
            {idea}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={saving}
          maxLength={60}
          aria-label="Nombre de la tag"
          placeholder="O escribe la tuya"
          className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-gray-200 px-4 text-base text-gray-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#0d9488]"
        />
        <button type="submit" disabled={saving || !name.trim()} className="min-h-[48px] rounded-xl bg-[#0d9488] px-5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-40">
          {saving ? 'Creando…' : 'Crear tag'}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </form>
  )
}

function InstallBody({ android }: { android: boolean }) {
  const [platform, setPlatform] = useState<Platform>(android ? 'android' : 'ios')
  const options: Array<[Platform, string]> = [
    ['ios', 'iPhone'],
    ['android', 'Android'],
  ]
  return (
    <>
      <Intro>MyBrain se instala desde el navegador, sin pasar por la tienda de aplicaciones. Al abrirla desde su icono, este paso se marca solo.</Intro>
      <div className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-1" role="group" aria-label="Tipo de móvil">
        {options.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={platform === key}
            onClick={() => setPlatform(key)}
            className={`min-h-[40px] rounded-full px-4 text-sm font-semibold transition-colors ${platform === key ? 'bg-slate-900 text-white' : 'text-gray-600'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <InstallVisual platform={platform} />
      {platform === 'ios' ? (
        <NumberedList
          items={[
            <>
              Abre <strong>mybrain-finance.vercel.app</strong> en <strong>Safari</strong>.
            </>,
            <>
              Toca <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba). En iOS 26 está dentro del menú <strong>···</strong>.
            </>,
            <>
              Elige <strong>Añadir a pantalla de inicio</strong>, deja activado <strong>Abrir como app web</strong> si aparece y pulsa <strong>Añadir</strong>.
            </>,
            <>Abre MyBrain desde el icono nuevo e inicia sesión. La guía sigue donde la dejaste.</>,
          ]}
        />
      ) : (
        <NumberedList
          items={[
            <>
              Abre <strong>mybrain-finance.vercel.app</strong> en <strong>Chrome</strong>.
            </>,
            <>
              Toca el menú <strong>⋮</strong> y elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.
            </>,
            <>Abre MyBrain desde el icono nuevo. La guía sigue donde la dejaste.</>,
          ]}
        />
      )}
      <Tip>
        Con la app instalada puedes activar los avisos en <strong>Configuración → Notificaciones</strong>.
      </Tip>
    </>
  )
}

/* ---------- Definiciones ---------- */

const DEFINITIONS: Array<[string, string]> = [
  ['Familia', 'El espacio compartido donde viven los movimientos. Puedes tener varias y cambiar de una a otra en el menú.'],
  ['Vertical y subvertical', 'El tema del gasto y su detalle (Ocio › Comer fuera). Las creas y ordenas tú.'],
  ['Tag', 'Agrupa movimientos de distintas verticales: un viaje, una boda, una reforma.'],
  ['Partida', 'Una bolsa de dinero con un propósito (Fijo, Vida, Viajes…). Puede ser mensual o anual.'],
  ['Reparto del ingreso', 'Cómo se divide cada ingreso entre las partidas. Lo que no se reparte va a ahorro.'],
  ['Cierre de mes', 'El día 1 decides qué hacer con lo que sobró en cada partida: pasarlo a ahorro o al mes siguiente.'],
  ['Control de gasto', 'Un tope para una vertical o subvertical concreta. Solo vigila y avisa.'],
  ['Mes declarado', 'El mes en el que cuenta el movimiento. Útil si cobras a final de mes y quieres imputarlo al siguiente.'],
  ['Gasto pendiente', 'Un pago que ha llegado del atajo o de un recurrente y aún no cuenta. Al completarlo pasa a ser un gasto normal.'],
  ['Gasto recurrente', 'Un gasto que se repite (alquiler, luz). El día del cobro se crea solo como pendiente.'],
]

function Glossary() {
  return (
    <details className="border-t border-gray-100 bg-gray-50 px-4 sm:px-6">
      <summary className="flex min-h-[52px] cursor-pointer items-center text-sm font-semibold text-gray-700">Qué significa cada palabra</summary>
      <dl className="space-y-2.5 pb-5">
        {DEFINITIONS.map(([term, text]) => (
          <div key={term}>
            <dt className="text-sm font-semibold text-gray-900">{term}</dt>
            <dd className="text-sm leading-relaxed text-gray-600">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
