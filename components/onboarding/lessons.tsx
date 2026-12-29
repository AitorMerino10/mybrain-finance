'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { GuideStepId } from '@/lib/onboarding'
import { AnalyticsExample } from './GuideAnalyticsStep'
import { startTour } from './Tour'

/**
 * Lo que explica cada paso cuando ya está hecho. Se abre desde Ayuda (/guia?paso=…&repaso=1) y al volver atrás en la guía.
 */
type Lesson = {
  emoji: string
  title: string
  /** Para la tarjeta de Ayuda */
  short: string
  intro: string
  points: Array<{ name: string; example?: string; text: string }>
  /** Dónde se hace en la app */
  where?: { label: string; path: string }
  /** Capítulo del tour que lo enseña en la pantalla real */
  chapter?: string
  iphoneOnly?: boolean
}

export const LESSONS: Record<GuideStepId, Lesson> = {
  verticales: {
    emoji: '🗂️',
    title: 'Verticales y subverticales',
    short: 'Para saber en qué se va el dinero',
    intro: 'Ordenan tus gastos por tema. Cada gasto lleva una vertical y una subvertical.',
    points: [
      { name: 'Vertical', example: '🍽️ Ocio', text: 'El tema del gasto.' },
      { name: 'Subvertical', example: 'Comer fuera', text: 'El detalle. Mejor una sola cosa en cada una: así sabes qué es lo que sube.' },
      { name: 'Crear o cambiar', text: 'En Configuración › Verticales. «+ Nueva vertical» crea una; «+ Subvertical» añade el detalle y «Editar» cambia el nombre o borra.' },
    ],
    where: { label: 'Ir a mis verticales', path: '/settings?section=verticales' },
    chapter: 'Verticales',
  },
  presupuesto: {
    emoji: '📖',
    title: 'Presupuesto y partidas',
    short: 'Cuánto quieres gastar en cada cosa',
    intro: 'Repartes lo que ingresas en partidas. Cada gasto se descuenta de la suya.',
    points: [
      { name: 'Partida', example: '🎉 Vida', text: 'Una bolsa de dinero con un fin. Puede ser al mes o al año.' },
      { name: 'Relación', example: 'Comer fuera va a Vida', text: 'Cada subvertical va a una partida. Al apuntar una cena, se descuenta sola de Vida.' },
      { name: 'Fechas', example: 'De enero a diciembre', text: 'Puede durar un año, un verano o los meses que elijas.' },
      { name: 'Calculadora', text: 'Te propone importes con tus gastos pasados. Con «Estimar por subvertical» los calculas tú.' },
    ],
    where: { label: 'Ir a mi presupuesto', path: '/budgets' },
    chapter: 'Tu presupuesto',
  },
  tag: {
    emoji: '🏷️',
    title: 'Tags',
    short: 'Para sumar un viaje o una boda',
    intro: 'Juntan gastos de algo concreto, aunque sean de verticales distintas. Son opcionales.',
    points: [
      { name: 'Ejemplo', example: '🏷️ Viaje de verano', text: 'Los vuelos, las cenas y la gasolina llevan la misma tag, y ves cuánto costó todo el viaje.' },
      { name: 'Crear una', text: 'Al apuntar un gasto, en el campo de la tag. Ahí también puedes ocultar las que ya no uses.' },
      { name: 'Ver cuánto suma', text: 'En Analítica › Comparador puedes enfrentar una tag con otra.' },
    ],
    where: { label: 'Apuntar un gasto con tag', path: '/?action=new-transaction' },
  },
  gasto: {
    emoji: '🧾',
    title: 'Apuntar un gasto',
    short: 'Qué va en cada campo',
    intro: 'Toca el + desde casi cualquier pantalla. Esto es lo que va en cada campo.',
    points: [
      { name: 'Importe', example: '42,50 €', text: 'Lo que has pagado.' },
      { name: 'Vertical y subvertical', example: '🍽️ Ocio › Comer fuera', text: 'En qué ha sido.' },
      { name: 'Partida', example: '🎉 Vida', text: 'De dónde se descuenta. Se rellena sola según la subvertical.' },
      { name: 'Mes declarado', example: 'Febrero', text: 'El mes en el que cuenta, aunque pagues otro día. Si cobras el 30 de enero para vivir en febrero, pon febrero.' },
      { name: 'Tag', example: '🏷️ Boda', text: 'Opcional, para juntarlo con otros gastos.' },
      { name: 'Lugar', example: '📍 El restaurante', text: 'Opcional. Luego lo ves en el mapa de gastos.' },
    ],
    where: { label: 'Apuntar un gasto', path: '/?action=new-transaction' },
    chapter: 'Apuntar',
  },
  analitica: {
    emoji: '📊',
    title: 'Analítica',
    short: 'Entender tus meses',
    intro: 'Todo lo que apuntas acaba aquí. Tiene cuatro pestañas.',
    points: [
      { name: 'General', text: 'Ingresos, gastos y ahorro mes a mes, y en qué verticales se va.' },
      { name: 'Detalle', text: 'Todos tus movimientos. Toca un importe, una fecha o una vertical para cambiarlo.' },
      { name: 'Comparador', example: 'Ocio: noviembre y diciembre', text: 'Enfrenta meses, verticales o tags.' },
      { name: 'Presupuestos', text: 'Lo gastado frente a lo previsto en cada partida.' },
    ],
    where: { label: 'Abrir mi analítica', path: '/analytics' },
    chapter: 'Analítica',
  },
  instalar: {
    emoji: '📲',
    title: 'Tener la app en el móvil',
    short: 'Con su icono, como cualquier otra',
    intro: 'Se instala desde el navegador, sin pasar por la tienda de apps.',
    points: [],
  },
  widget: {
    emoji: '📱',
    title: 'Widget del iPhone',
    short: 'Tu mes, sin abrir la app',
    intro: 'Enseña cuánto llevas gastado este mes frente a tu presupuesto.',
    points: [
      { name: 'Qué cuenta', text: 'Solo tus partidas mensuales. Las anuales, como Viajes, no entran.' },
      { name: 'La rayita de la barra', text: 'Marca lo que tocaría llevar gastado a día de hoy. Si la barra la pasa, vas rápido.' },
      { name: 'Cuándo se actualiza', text: 'Lo decide el iPhone, normalmente cada 15 o 30 minutos.' },
      { name: 'Si lo tocas', text: 'Se abre MyBrain.' },
    ],
    where: { label: 'Mi clave y más detalle', path: '/settings?section=widget' },
    iphoneOnly: true,
  },
  atajo: {
    emoji: '⚡',
    title: 'Pagos con Apple Pay',
    short: 'Que los gastos se apunten solos',
    intro: 'Al pagar con el iPhone o el reloj, el gasto llega solo a MyBrain.',
    points: [
      { name: '1. Pagas', text: 'Con Apple Pay. Con la tarjeta física no funciona.' },
      { name: '2. Te llega como pendiente', text: 'Aparece en Inicio con el importe y el comercio. Todavía no cuenta en ningún número.' },
      { name: '3. Lo completas', text: 'Toca «Completar», ponle la vertical y guarda. Desde ese momento cuenta. Si no lo quieres, bórralo.' },
    ],
    where: { label: 'Mi clave y más detalle', path: '/settings?section=pagos' },
    iphoneOnly: true,
  },
}

export const withFamily = (path: string, idFamily: string) => `${path}${path.includes('?') ? '&' : '?'}family=${idFamily}`
export const lessonHref = (id: GuideStepId, idFamily: string) => withFamily(`/guia?paso=${id}&repaso=1`, idFamily)

export function LessonBody({ id, idFamily }: { id: GuideStepId; idFamily: string }) {
  const { points, where, chapter } = LESSONS[id]
  return (
    <div className="mb-5">
      {points.length > 0 && (
        <dl className="divide-y divide-gray-100 rounded-2xl border border-gray-200">
          {points.map((point) => (
            <div key={point.name} className="px-4 py-3.5">
              <dt className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <span className="font-semibold text-gray-900">{point.name}</span>
                {point.example && <span className="rounded-full bg-[#90EBD6]/35 px-3 py-1 text-sm font-medium text-teal-900">{point.example}</span>}
              </dt>
              <dd className="mt-1 leading-relaxed text-gray-600">{point.text}</dd>
            </div>
          ))}
        </dl>
      )}
      {(where || chapter) && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {chapter && (
            <button
              type="button"
              onClick={() => startTour(idFamily, { chapter, back: lessonHref(id, idFamily) })}
              className="min-h-[48px] rounded-xl bg-slate-900 px-5 font-semibold text-white hover:bg-slate-700"
            >
              Enséñamelo en la app
            </button>
          )}
          {where && (
            <Link href={withFamily(where.path, idFamily)} className="flex min-h-[48px] items-center justify-center rounded-xl border border-[#0d9488] px-5 font-semibold text-[#0d9488] hover:bg-[#90EBD6]/15">
              {where.label}
            </Link>
          )}
        </div>
      )}
      {id === 'analitica' && (
        <div className="mt-6">
          <AnalyticsExample />
        </div>
      )}
    </div>
  )
}

/** Los temas, siempre a mano en Ayuda */
export function HelpTopics({ idFamily }: { idFamily: string }) {
  const [android, setAndroid] = useState(false)
  useEffect(() => setAndroid(/android/i.test(navigator.userAgent)), [])
  const topics = (Object.entries(LESSONS) as Array<[GuideStepId, Lesson]>).filter(([, lesson]) => !(android && lesson.iphoneOnly))
  return (
    <section aria-labelledby="temas-ayuda">
      <h2 id="temas-ayuda" className="mb-3 text-xl font-bold text-gray-900">
        ¿Qué quieres repasar?
      </h2>
      <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white shadow-sm sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:border-0 sm:bg-transparent sm:shadow-none">
        {topics.map(([id, lesson]) => (
          <li key={id}>
            <Link href={lessonHref(id, idFamily)} className="flex min-h-[68px] items-center gap-3 px-4 py-2.5 sm:rounded-2xl sm:border sm:border-gray-100 sm:bg-white sm:shadow-sm sm:hover:border-[#0d9488]">
              <span className="text-2xl" aria-hidden>
                {lesson.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-gray-900">{lesson.title}</span>
                <span className="block text-sm text-gray-500">{lesson.short}</span>
              </span>
              <span aria-hidden className="text-gray-400">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
