'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { readOnboardingState, writeOnboardingState } from './onboarding-storage'

type Platform = 'ios' | 'android'

const STEP_COUNT = 8

type Definition = { term: string; text: ReactNode }

type Step = {
  id: string
  emoji: string
  short: string
  title: string
  intro: ReactNode
  visual: ReactNode
  body: ReactNode
  definitions?: Definition[]
  cta?: { label: string; href: string }
}

/* ---------- Piezas visuales ---------- */

/** Marco de móvil para las ilustraciones de cada paso. */
function Phone({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className="mx-auto w-[200px] shrink-0 rounded-[2.2rem] border-[6px] border-slate-900 bg-slate-900 shadow-xl">
      <div className={`relative h-[360px] overflow-hidden rounded-[1.7rem] ${dark ? 'bg-[#071A2B] text-white' : 'bg-gray-50'}`}>
        <div className="absolute left-1/2 top-2 h-4 w-16 -translate-x-1/2 rounded-full bg-slate-900" />
        <div className="h-full px-3 pb-3 pt-9">{children}</div>
      </div>
    </div>
  )
}

function NumberedList({ items }: { items: ReactNode[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#90EBD6] text-xs font-bold text-[#0d9488]">
            {index + 1}
          </span>
          <span className="min-w-0 text-sm leading-relaxed text-gray-700">{item}</span>
        </li>
      ))}
    </ol>
  )
}

function Tip({ children, tone = 'teal' }: { children: ReactNode; tone?: 'teal' | 'amber' }) {
  const styles = tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-[#90EBD6]/50 bg-[#90EBD6]/10 text-gray-700'
  return <div className={`rounded-xl border p-3 text-sm leading-relaxed ${styles}`}>{children}</div>
}

function WelcomeVisual() {
  return (
    <Phone dark>
      <p className="text-[10px] uppercase tracking-widest text-white/50">Inicio</p>
      <p className="mt-1 text-lg font-bold italic">MyBrain</p>
      <div className="mt-3 rounded-xl bg-white/10 p-2.5">
        <p className="text-[10px] text-white/60">Este mes</p>
        <p className="text-base font-semibold">-1.240,50 €</p>
        <div className="mt-2 h-1.5 rounded-full bg-white/10">
          <div className="h-1.5 w-2/3 rounded-full bg-[#90EBD6]" />
        </div>
      </div>
      <div className="mt-2 space-y-1.5">
        {[
          ['🛒', 'Supermercado', '-54,20'],
          ['🍽️', 'Restaurantes', '-32,00'],
          ['💼', 'Nómina', '+2.100,00'],
        ].map(([icon, label, amount]) => (
          <div key={label} className="flex items-center justify-between rounded-lg bg-white/5 px-2 py-1.5 text-[11px]">
            <span>
              {icon} {label}
            </span>
            <span className="tabular-nums text-white/80">{amount}</span>
          </div>
        ))}
      </div>
      <div className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#90EBD6] text-xl font-bold text-[#0d9488] shadow-lg">+</div>
    </Phone>
  )
}

function InstallVisual({ platform }: { platform: Platform }) {
  if (platform === 'android') {
    return (
      <Phone>
        <div className="flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[9px] text-gray-500 shadow-sm">
          <span className="flex-1 truncate">mybrain-finance.vercel.app</span>
          <span className="rounded bg-[#90EBD6] px-1 font-bold text-[#0d9488]">⋮</span>
        </div>
        <div className="ml-auto mt-1 w-[130px] rounded-lg bg-white p-1 text-[10px] shadow-lg">
          <p className="px-2 py-1 text-gray-500">Nueva pestaña</p>
          <p className="px-2 py-1 text-gray-500">Historial</p>
          <p className="rounded bg-[#90EBD6]/40 px-2 py-1 font-semibold text-gray-900">📲 Instalar aplicación</p>
          <p className="px-2 py-1 text-gray-500">Compartir…</p>
        </div>
        <div className="mt-6 grid grid-cols-4 gap-2 px-1">
          {['📷', '💬', '🗺️'].map((icon) => (
            <div key={icon} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-base shadow-sm">
              {icon}
            </div>
          ))}
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#071A2B] text-[10px] font-bold italic text-[#90EBD6] ring-2 ring-[#90EBD6]">MB</div>
        </div>
        <p className="mt-2 text-center text-[10px] text-gray-500">Aparece junto a tus apps</p>
      </Phone>
    )
  }
  return (
    <Phone>
      <p className="text-center text-[9px] text-gray-400">mybrain-finance.vercel.app</p>
      <div className="mt-3 rounded-2xl bg-white p-2 text-[10px] shadow-lg">
        <p className="mb-1 text-center text-[9px] font-semibold text-gray-400">Compartir</p>
        <p className="border-b border-gray-100 px-2 py-1.5 text-gray-500">Copiar</p>
        <p className="border-b border-gray-100 px-2 py-1.5 text-gray-500">Añadir a favoritos</p>
        <p className="rounded-lg bg-[#90EBD6]/40 px-2 py-1.5 font-semibold text-gray-900">➕ Añadir a pantalla de inicio</p>
      </div>
      <div className="mt-4 rounded-2xl bg-white p-2 text-[10px] shadow-sm">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#071A2B] text-[9px] font-bold italic text-[#90EBD6]">MB</div>
          <span className="font-semibold text-gray-900">MyBrain</span>
        </div>
        <p className="mt-1.5 text-gray-500">Abrir como app web: <span className="font-semibold text-teal-600">Sí</span></p>
        <p className="mt-1.5 text-right font-semibold text-blue-600">Añadir</p>
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-6 rounded-full bg-white px-4 py-1.5 text-sm shadow">
        <span className="text-gray-400">‹</span>
        <span className="rounded-full bg-[#90EBD6] px-1.5 text-[#0d9488]">⬆︎</span>
        <span className="text-gray-400">···</span>
      </div>
    </Phone>
  )
}

function NotificationsVisual() {
  const items = [
    ['📲', 'Pendiente: Mercadona', '54,20 € · Toca para completarlo', 'ahora'],
    ['🔁', 'Cobro recurrente', 'Netflix 13,99 € listo para revisar', '8:00'],
    ['📖', 'Presupuesto al límite', 'Vida: has usado el 92 %', 'ayer'],
  ]
  return (
    <Phone dark>
      <p className="text-center text-3xl font-light tabular-nums">9:41</p>
      <p className="text-center text-[10px] text-white/60">martes, 15 de diciembre</p>
      <div className="mt-4 space-y-2">
        {items.map(([icon, title, text, when]) => (
          <div key={title} className="rounded-xl bg-white/15 p-2 backdrop-blur">
            <div className="flex items-center justify-between text-[9px] text-white/60">
              <span>
                {icon} MYBRAIN
              </span>
              <span>{when}</span>
            </div>
            <p className="text-[11px] font-semibold">{title}</p>
            <p className="text-[10px] text-white/70">{text}</p>
          </div>
        ))}
      </div>
    </Phone>
  )
}

function ShortcutVisual() {
  const flow = [
    ['💳', 'Pagas con Apple Pay', 'iPhone o reloj'],
    ['⚡', 'El atajo avisa a MyBrain', 'importe, comercio, tarjeta y lugar'],
    ['🔔', 'Te llega una notificación', 'el gasto queda pendiente'],
    ['✅', 'Lo completas en 2 toques', 'vertical y partida'],
  ]
  return (
    <div className="mx-auto w-full max-w-[240px] space-y-1.5">
      {flow.map(([icon, title, text], index) => (
        <div key={title}>
          <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#90EBD6]/30 text-xl">{icon}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-gray-900">{title}</span>
              <span className="block text-xs text-gray-500">{text}</span>
            </span>
          </div>
          {index < flow.length - 1 && <div className="mx-auto h-3 w-0.5 bg-[#90EBD6]" />}
        </div>
      ))}
    </div>
  )
}

function WidgetVisual() {
  return (
    <Phone dark>
      <p className="text-center text-[10px] text-white/60">Quedan 540 € · 62%</p>
      <div className="mt-1 flex items-center justify-center gap-2">
        <div className="flex h-11 w-11 flex-col items-center justify-center rounded-full border-[3px] border-[#90EBD6] bg-white/10 ring-2 ring-[#90EBD6]/40">
          <span className="text-[11px] font-bold leading-none">62%</span>
          <span className="text-[7px] text-white/70">mes</span>
        </div>
        <p className="text-4xl font-light tabular-nums">9:41</p>
      </div>
      <div className="mx-auto mt-2 w-[150px] rounded-lg bg-white/15 px-2 py-1.5 ring-2 ring-[#90EBD6]/40">
        <p className="text-[10px] font-semibold">MyBrain · diciembre</p>
        <p className="text-[9px]">860 € de 1.400 €</p>
        <div className="mt-1 h-1.5 rounded-full bg-white/20">
          <div className="relative h-1.5 w-[62%] rounded-full bg-[#90EBD6]" />
        </div>
      </div>
      <div className="mt-5 rounded-2xl bg-white p-3 text-gray-900 shadow-lg">
        <p className="text-[9px] text-gray-500">Mes de diciembre</p>
        <p className="text-xl font-bold tabular-nums">540 €</p>
        <p className="text-[9px] text-gray-500">quedan de 1.400 €</p>
        {[
          ['Fijo', '870 / 900', 'w-[96%] bg-[#0d9488]'],
          ['Vida', '455 / 400', 'w-full bg-red-400'],
        ].map(([name, amount, bar]) => (
          <div key={name} className="mt-1.5">
            <div className="flex justify-between text-[9px]">
              <span className="font-medium">{name}</span>
              <span className="tabular-nums text-gray-500">{amount}</span>
            </div>
            <div className="mt-0.5 h-1 rounded-full bg-gray-100">
              <div className={`h-1 rounded-full ${bar}`} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[9px] text-white/60">Pantalla de bloqueo e inicio</p>
    </Phone>
  )
}

function SettingsVisual() {
  const rows = [
    ['🗂️', 'Verticales', 'Tus categorías y su orden'],
    ['🔔', 'Notificaciones', 'Qué avisos y a qué hora'],
    ['📲', 'Pagos con el móvil', 'Clave del atajo y tarjetas'],
    ['📱', 'Widget del iPhone', 'Tu mes en la pantalla'],
    ['🔁', 'Recurrentes', 'Alquiler, luz, suscripciones…'],
    ['📖', 'Presupuestos', 'Partidas e importes'],
  ]
  return (
    <Phone>
      <p className="text-sm font-bold italic text-gray-900">Configuración</p>
      <div className="mt-3 space-y-1.5">
        {rows.map(([icon, title, text]) => (
          <div key={title} className="flex items-center gap-2 rounded-xl bg-white p-2 shadow-sm">
            <span className="text-base">{icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold text-gray-900">{title}</span>
              <span className="block truncate text-[9px] text-gray-500">{text}</span>
            </span>
            <span className="text-gray-300">›</span>
          </div>
        ))}
      </div>
    </Phone>
  )
}

function BudgetsVisual() {
  const partidas = [
    { name: 'Fijo', kind: 'Mensual', given: 900, spent: 870 },
    { name: 'Necesario', kind: 'Mensual', given: 500, spent: 310 },
    { name: 'Vida', kind: 'Mensual', given: 400, spent: 455 },
    { name: 'Viaje', kind: 'Anual', given: 150, spent: 0 },
  ]
  return (
    <div className="mx-auto w-full max-w-[260px] space-y-3">
      <div className="rounded-2xl bg-slate-900 p-3 text-white">
        <p className="text-[10px] uppercase tracking-widest text-white/50">Ingreso del mes</p>
        <p className="text-lg font-semibold tabular-nums">2.100 €</p>
        <p className="text-[11px] text-white/70">Se reparte entre partidas · lo que sobra, a ahorro (150 €)</p>
      </div>
      {partidas.map((partida) => {
        const ratio = Math.min(partida.spent / partida.given, 1)
        const over = partida.spent > partida.given
        return (
          <div key={partida.name} className="rounded-xl border border-gray-100 bg-white p-2.5 shadow-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-gray-900">
                {partida.name} <span className="font-normal text-gray-400">· {partida.kind}</span>
              </span>
              <span className={`tabular-nums ${over ? 'text-red-600' : 'text-gray-600'}`}>
                {partida.spent} / {partida.given} €
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-gray-100">
              <div className={`h-2 rounded-full ${over ? 'bg-red-400' : 'bg-[#0d9488]'}`} style={{ width: `${Math.max(ratio * 100, 2)}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function DoneVisual({ done, steps }: { done: string[]; steps: Step[] }) {
  return (
    <div className="mx-auto w-full max-w-[260px] space-y-2">
      {steps
        .filter((step) => step.id !== 'listo')
        .map((step) => {
          const isDone = done.includes(step.id)
          return (
            <div key={step.id} className={`flex items-center gap-3 rounded-xl border p-2.5 text-sm ${isDone ? 'border-[#90EBD6] bg-[#90EBD6]/15' : 'border-gray-100 bg-white'}`}>
              <span className="text-lg">{step.emoji}</span>
              <span className="flex-1 font-medium text-gray-900">{step.short}</span>
              <span className={isDone ? 'text-[#0d9488]' : 'text-gray-300'}>{isDone ? '✓' : '○'}</span>
            </div>
          )
        })}
    </div>
  )
}

/* ---------- Guía ---------- */

export default function OnboardingGuide({ idFamily }: { idFamily: string }) {
  const family = `family=${idFamily}`
  const [current, setCurrent] = useState(0)
  const [done, setDone] = useState<string[]>([])
  const [platform, setPlatform] = useState<Platform>('ios')
  const [installed, setInstalled] = useState(false)
  const touchStart = useRef<number | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const pillsRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const saved = readOnboardingState()
    setDone(saved.done)
    const fromHash = Number(window.location.hash.match(/^#paso-(\d+)$/)?.[1])
    setCurrent(Math.min(Number.isFinite(fromHash) && fromHash > 0 ? fromHash - 1 : saved.step, STEP_COUNT - 1))
    setPlatform(/android/i.test(navigator.userAgent) ? 'android' : 'ios')
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
  }, [])

  const steps: Step[] = [
    {
      id: 'bienvenida',
      emoji: '👋',
      short: 'Conceptos básicos',
      title: 'Bienvenido a MyBrain Finance',
      intro: (
        <>
          Aquí apuntáis los gastos e ingresos de toda la familia para saber, sin esfuerzo, en qué se va el dinero. En 5 minutos lo dejas listo: instala la app,
          conecta los pagos del móvil, pon el widget, ajusta tus categorías y entiende los presupuestos.
        </>
      ),
      visual: <WelcomeVisual />,
      body: (
        <Tip>
          <strong>Lo único que tienes que hacer cada día:</strong> registrar los gastos. Con el botón <strong>+</strong> son unos segundos y, si configuras el atajo del paso
          4, los pagos con el móvil se apuntan solos.
        </Tip>
      ),
      definitions: [
        { term: 'Familia', text: 'El espacio compartido donde viven los movimientos. Puedes tener varias (personal, pareja, empresa) y cambiar de una a otra en el menú.' },
        { term: 'Movimiento', text: 'Cada gasto o ingreso. Lleva importe, fecha, vertical, quién lo paga y, si quieres, etiquetas, lugar y comentario.' },
        { term: 'Vertical y subvertical', text: 'La categoría y subcategoría del movimiento (Casa › Luz, Ocio › Restaurantes). Las creas y ordenas tú.' },
        { term: 'Etiqueta', text: 'Agrupa movimientos de distintas verticales: un viaje, una boda, una reforma. Luego la analizas por separado.' },
        { term: 'Reparto entre personas', text: 'Un gasto puede ser de una persona o compartirse. Así cada uno ve lo que realmente le corresponde.' },
        { term: 'Mes declarado', text: 'El mes en el que cuenta el movimiento. Útil si cobras la nómina a final de mes y quieres imputarla al siguiente.' },
      ],
      cta: { label: 'Registrar mi primer movimiento', href: `/?${family}&action=new-transaction` },
    },
    {
      id: 'instalar',
      emoji: '📲',
      short: 'Instalar la app',
      title: 'Instala MyBrain como una app',
      intro: (
        <>
          MyBrain es una web que se instala en el móvil sin pasar por la App Store ni Google Play. Se abre a pantalla completa desde su icono y, en iPhone, es{' '}
          <strong>imprescindible</strong> para recibir notificaciones.
        </>
      ),
      visual: <InstallVisual platform={platform} />,
      body: (
        <div className="space-y-4">
          {installed && (
            <Tip>
              <strong>✓ Ya estás usando la app instalada.</strong> Puedes pasar al siguiente paso.
            </Tip>
          )}
          <div className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-1" role="tablist" aria-label="Tipo de móvil">
            {(
              [
                ['ios', '📱 iPhone'],
                ['android', '🤖 Android'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={platform === key}
                onClick={() => setPlatform(key)}
                className={`min-h-[40px] rounded-full px-4 text-sm font-semibold transition-colors ${platform === key ? 'bg-slate-900 text-white' : 'text-gray-600'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {platform === 'ios' ? (
            <NumberedList
              items={[
                <>
                  Abre <strong>mybrain-finance.vercel.app</strong> en <strong>Safari</strong> (también vale Chrome en iOS 16.4 o posterior).
                </>,
                <>
                  Toca el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba). En iOS 26 está dentro del menú <strong>···</strong> de la barra.
                </>,
                <>
                  Baja y elige <strong>Añadir a pantalla de inicio</strong>. Si aparece la opción <strong>Abrir como app web</strong>, déjala activada.
                </>,
                <>
                  Pulsa <strong>Añadir</strong>. Desde ahora abre MyBrain siempre desde el icono nuevo, no desde Safari.
                </>,
                <>Inicia sesión con Google dentro de la app instalada (la sesión de Safari no se comparte).</>,
              ]}
            />
          ) : (
            <NumberedList
              items={[
                <>
                  Abre <strong>mybrain-finance.vercel.app</strong> en <strong>Chrome</strong>.
                </>,
                <>
                  Toca el menú <strong>⋮</strong> (arriba a la derecha).
                </>,
                <>
                  Elige <strong>Instalar aplicación</strong> (en algunos móviles pone <strong>Añadir a pantalla de inicio</strong>) y confirma.
                </>,
                <>El icono de MyBrain aparecerá con el resto de tus apps. Ábrela desde ahí.</>,
              ]}
            />
          )}
        </div>
      ),
      definitions: [
        { term: 'App web (PWA)', text: 'Una web que se instala como app: icono propio, pantalla completa y notificaciones, sin tienda de aplicaciones. Se actualiza sola.' },
      ],
    },
    {
      id: 'notificaciones',
      emoji: '🔔',
      short: 'Activar avisos',
      title: 'Activa las notificaciones',
      intro: <>Las notificaciones son las que te recuerdan completar los gastos pendientes, revisar los cobros recurrentes y cerrar el mes. Se activan en cada móvil.</>,
      visual: <NotificationsVisual />,
      body: (
        <div className="space-y-4">
          <NumberedList
            items={[
              <>Abre MyBrain desde el icono de la app instalada (paso anterior).</>,
              <>
                Ve a <strong>Configuración → Notificaciones</strong> y pulsa <strong>Activar</strong>. Acepta el permiso que te pide el móvil.
              </>,
              <>Elige qué avisos quieres y a qué hora (hora de Madrid). Puedes cambiarlo cuando quieras.</>,
            ]}
          />
          <Tip tone="amber">
            Si en su día dijiste «No permitir», el móvil ya no vuelve a preguntar. Actívalo a mano en los ajustes del móvil: <strong>Ajustes → Notificaciones → MyBrain</strong>.
          </Tip>
        </div>
      ),
      definitions: [
        { term: 'Recordatorio diario', text: 'Un aviso por la noche para que apuntes lo que hayas gastado y no se te acumule.' },
        { term: 'Pendientes sin completar', text: 'Te recuerda los gastos que llegaron del atajo y aún no tienen vertical.' },
        { term: 'Cobros recurrentes', text: 'El día del cobro se crea el gasto (alquiler, Netflix…) y te avisamos para revisarlo.' },
        { term: 'Al límite y cierre de mes', text: 'Avisos cuando una partida o un control de gasto se acerca a su tope, y el día 1 para cerrar el mes anterior.' },
      ],
      cta: { label: 'Abrir Notificaciones', href: `/settings?${family}&section=notificaciones` },
    },
    {
      id: 'atajo',
      emoji: '⚡',
      short: 'Atajo de pagos',
      title: 'Apunta solo cada pago con el móvil',
      intro: (
        <>
          Con una automatización de la app <strong>Atajos</strong> del iPhone, cada vez que pagas con Apple Pay (móvil o reloj) MyBrain recibe el importe, el comercio, la tarjeta y
          el lugar. Lo guarda como <strong>pendiente</strong> y te avisa para que lo completes.
        </>
      ),
      visual: <ShortcutVisual />,
      body: (
        <div className="space-y-4">
          <NumberedList
            items={[
              <>
                En MyBrain ve a <strong>Configuración → Pagos con el móvil</strong> y pulsa <strong>Crear clave</strong>. Cópiala en ese momento: solo se muestra una vez.
              </>,
              <>
                En el iPhone abre <strong>Atajos → Automatización → +</strong> y elige <strong>Transacción</strong> (de la Cartera). Marca tus tarjetas y{' '}
                <strong>Ejecutar inmediatamente</strong>.
              </>,
              <>
                <strong>Crear atajo nuevo</strong> con dos acciones: <strong>Obtener ubicación actual</strong> y <strong>Obtener contenido de URL</strong>.
              </>,
              <>
                En la segunda, pega la URL y la clave que te da MyBrain (método <strong>POST</strong>, encabezado <code>Authorization</code>, cuerpo <strong>JSON</strong>) y añade
                los campos <code>amount</code>, <code>merchant</code>, <code>card</code>, <code>date</code>, <code>latitude</code> y <code>longitude</code>. En la pantalla de
                Pagos con el móvil tienes cada valor explicado y con botón de copiar.
              </>,
              <>
                Guarda, y haz un pago pequeño para probar: te llegará la notificación y verás el gasto en <strong>Inicio → Pendientes de completar</strong>.
              </>,
            ]}
          />
          <Tip>
            <strong>Asigna tus tarjetas</strong> en la misma pantalla: así un pago con la tarjeta de tu pareja se le asigna automáticamente a esa persona, y una tarjeta conjunta se
            reparte entre los dos.
          </Tip>
          <Tip tone="amber">
            Solo funciona en iPhone y con pagos del móvil o el reloj (Apple Pay), no con la tarjeta física. En Android, registra los gastos con el botón <strong>+</strong>.
          </Tip>
        </div>
      ),
      definitions: [
        { term: 'Gasto pendiente', text: 'Un pago que ha llegado pero aún no cuenta en ningún número. Al completarlo (vertical y partida) pasa a ser un gasto normal. Si no lo quieres, bórralo.' },
        { term: 'Clave personal', text: 'Una contraseña solo para el atajo. Si la pierdes o cambias de móvil, crea otra y la anterior deja de funcionar.' },
        { term: 'Asignación de tarjetas', text: 'Indica de quién es cada tarjeta para repartir automáticamente los pagos que llegan del atajo.' },
      ],
      cta: { label: 'Abrir Pagos con el móvil', href: `/settings?${family}&section=pagos` },
    },
    {
      id: 'widget',
      emoji: '📱',
      short: 'Widget',
      title: 'Mira tu mes sin abrir la app',
      intro: (
        <>
          Con un widget en la pantalla de bloqueo o de inicio del iPhone ves de un vistazo cuánto llevas gastado este mes frente a tu presupuesto mensual. Funciona con la app
          gratuita <strong>Scriptable</strong> y cada persona de la familia ve sus propios números.
        </>
      ),
      visual: <WidgetVisual />,
      body: (
        <div className="space-y-4">
          <NumberedList
            items={[
              <>
                Instala <strong>Scriptable</strong> desde la App Store (es gratis).
              </>,
              <>
                En MyBrain ve a <strong>Configuración → Widget del iPhone</strong>, pulsa <strong>Crear clave</strong> y después <strong>Copiar script para Scriptable</strong>. El
                script ya lleva tu clave dentro, y solo se puede copiar en ese momento.
              </>,
              <>
                Abre Scriptable, pulsa <strong>+</strong>, pega el script y ponle de nombre <strong>MyBrain</strong> (tocando el título). Pulsa ▶︎ para probarlo: debería salir tu
                mes.
              </>,
              <>
                <strong>Pantalla de bloqueo:</strong> mantén pulsada la pantalla bloqueada → <strong>Personalizar</strong> → <strong>Pantalla bloqueada</strong> → toca la zona de
                widgets → <strong>Scriptable</strong> → elige el círculo o el rectángulo. Toca el widget y en <strong>Script</strong> elige <strong>MyBrain</strong>.
              </>,
              <>
                <strong>Pantalla de inicio (opcional):</strong> mantén pulsado el fondo → <strong>Editar</strong> → <strong>Añadir widget</strong> → <strong>Scriptable</strong>,
                elige tamaño y, al tocarlo, el script <strong>MyBrain</strong>.
              </>,
            ]}
          />
          <Tip>
            Tienes tres formatos: el <strong>círculo</strong> muestra el % del presupuesto gastado, el <strong>rectángulo</strong> lo gastado frente al presupuesto y la
            <strong> línea sobre la hora</strong> lo que te queda. En la pantalla de inicio, los tamaños mediano y grande añaden el detalle por partida. La rayita de la barra marca lo que tocaría llevar gastado a día de hoy.
          </Tip>
          <Tip tone="amber">
            Solo en iPhone. iOS decide cuándo refrescar los widgets (normalmente cada 15–30 minutos). Si creas una clave nueva, la anterior deja de funcionar y tendrás que pegar
            el script otra vez.
          </Tip>
        </div>
      ),
      definitions: [
        { term: 'Scriptable', text: 'Una app gratuita del iPhone que ejecuta pequeños scripts y los muestra como widgets. MyBrain te da el script hecho.' },
        { term: 'Clave de solo lectura', text: 'La clave del widget solo sirve para ver tu resumen del mes: con ella no se puede cambiar nada. Es distinta de la del atajo de pagos.' },
        { term: 'Presupuesto mensual', text: 'La suma de tus partidas mensuales. Las anuales (Viaje, Regalos…) no entran en el widget.' },
      ],
      cta: { label: 'Abrir Widget del iPhone', href: `/settings?${family}&section=widget` },
    },
    {
      id: 'ajustes',
      emoji: '⚙️',
      short: 'Configuración',
      title: 'Deja la configuración a tu medida',
      intro: <>Todo se ajusta desde el menú Configuración. No hace falta tenerlo perfecto el primer día: empieza por las verticales y ve afinando.</>,
      visual: <SettingsVisual />,
      body: (
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            {
              icon: '🗂️',
              title: 'Verticales',
              text: 'Acepta las que te sugerimos (Gastos casa, Facturas, Ocio…) o crea las tuyas, y ordénalas: las primeras salen antes al registrar.',
              href: `/settings?${family}&section=verticales`,
            },
            {
              icon: '🔁',
              title: 'Recurrentes',
              text: 'Da de alta lo que se cobra solo (alquiler, luz, gimnasio). Ese día se crea un pendiente para que lo confirmes.',
              href: `/settings?${family}&section=recurrentes`,
            },
            {
              icon: '🔔',
              title: 'Notificaciones',
              text: 'Elige qué avisos recibes en este móvil y a qué hora.',
              href: `/settings?${family}&section=notificaciones`,
            },
            {
              icon: '📲',
              title: 'Pagos con el móvil',
              text: 'La clave del atajo y de quién es cada tarjeta.',
              href: `/settings?${family}&section=pagos`,
            },
            {
              icon: '📱',
              title: 'Widget del iPhone',
              text: 'Tu clave de solo lectura y el script para el widget de Scriptable.',
              href: `/settings?${family}&section=widget`,
            },
          ].map((item) => (
            <Link key={item.title} href={item.href} className="group rounded-xl border border-gray-100 bg-gray-50 p-3 transition-colors hover:border-[#90EBD6] hover:bg-white">
              <p className="text-sm font-semibold text-gray-900">
                {item.icon} {item.title} <span className="text-[#0d9488] opacity-0 transition-opacity group-hover:opacity-100">→</span>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">{item.text}</p>
            </Link>
          ))}
        </div>
      ),
      definitions: [
        { term: 'Orden', text: 'Las verticales se muestran en el orden que elijas. Pon arriba las más habituales para registrar más rápido.' },
        { term: 'Gasto recurrente', text: 'Una regla (importe, día del mes y cada cuántos meses) que genera el gasto como pendiente cuando toca.' },
      ],
    },
    {
      id: 'presupuestos',
      emoji: '📖',
      short: 'Presupuestos',
      title: 'Cómo funcionan los presupuestos',
      intro: (
        <>
          El presupuesto responde a «¿cuánto puedo gastar en cada cosa?». Cada ingreso se <strong>reparte</strong> entre unas bolsas llamadas <strong>partidas</strong>; cada
          gasto se descuenta de su partida. Lo que no se reparte o no se gasta es <strong>ahorro</strong>.
        </>
      ),
      visual: <BudgetsVisual />,
      body: (
        <div className="space-y-4">
          <NumberedList
            items={[
              <>
                <strong>Pulsa «Crear presupuesto»</strong> y acepta las partidas sugeridas: Fijo, Necesario y Vida cada mes, y Viajes al año. También puedes crear las tuyas.
              </>,
              <>
                <strong>Revisa a qué partida va cada vertical.</strong> Las sugeridas ya vienen relacionadas: al registrar «Compra comida» se propone sola la partida
                Necesario.
              </>,
              <>
                <strong>Pon los importes</strong> de cada persona. La <Link href={`/budgets/calculator?${family}`} className="font-semibold text-[#0d9488] hover:underline">calculadora</Link>{' '}
                te los propone a partir de tus ingresos y de lo que gastas de verdad.
              </>,
              <>
                <strong>Al registrar un ingreso</strong> se reparte solo según tu presupuesto. Puedes cambiar el reparto con «Desglosar / cambiar».
              </>,
              <>
                <strong>Sigue el mes</strong> en Inicio y en Analítica → Presupuestos: cuánto llevas gastado en cada partida frente a lo que le ha entrado.
              </>,
              <>
                <strong>Cierra el mes</strong> (te avisamos el día 1): el sobrante de cada partida pasa a ahorro o se queda como base del mes siguiente.
              </>,
            ]}
          />
          <Tip>
            ¿Vas bien en Vida pero se te va la mano comiendo fuera? Crea un <strong>control de gasto</strong> para Restaurantes: te avisa sin cambiar el cuadre del
            presupuesto.
          </Tip>
        </div>
      ),
      definitions: [
        { term: 'Partida', text: 'Una bolsa de dinero con un propósito (Fijo, Vida, Viaje…). Puede ser mensual (se renueva cada mes) o anual (se va llenando durante el año).' },
        { term: 'Subpartida', text: 'Una división opcional dentro de una partida, para afinar más (Viaje › Japón).' },
        { term: 'Importe presupuestado', text: 'Lo que cada persona destina a cada partida desde un mes concreto. Si lo cambias, se guarda la versión anterior en el histórico.' },
        { term: 'Reparto del ingreso', text: 'Cómo se divide cada ingreso entre las partidas. Lo que no se reparte va directamente a ahorro.' },
        { term: 'Sobrante y exceso', text: 'Sobrante: lo que entró en una partida y no se gastó. Exceso: lo gastado por encima de lo que entró, que se descuenta del ahorro.' },
        { term: 'Cierre de mes', text: 'Decide qué hacer con el sobrante de cada partida: pasarlo a ahorro o arrastrarlo al siguiente periodo. Se puede deshacer el último.' },
        { term: 'Control de gasto', text: 'Un tope para una vertical o subvertical concreta dentro de su partida. Solo vigila y avisa: no suma en el presupuesto.' },
      ],
      cta: { label: 'Abrir Presupuestos', href: `/budgets?${family}` },
    },
    {
      id: 'listo',
      emoji: '🎉',
      short: '¡Listo!',
      title: '¡Todo listo!',
      intro: <>Este es tu progreso. Puedes volver a esta guía cuando quieras desde Configuración → Ayuda.</>,
      visual: null,
      body: (
        <Tip>
          <strong>Consejo:</strong> durante el primer mes, revisa los pendientes cada noche y echa un vistazo a Analítica el día 1. En pocas semanas tendrás una foto clara de
          tus gastos.
        </Tip>
      ),
      cta: { label: 'Ir a Inicio', href: `/?${family}` },
    },
  ]

  const total = steps.length
  const step = steps[current] ?? steps[0]

  const goTo = useCallback(
    (index: number) => {
      const next = Math.max(0, Math.min(total - 1, index))
      setCurrent(next)
      writeOnboardingState({ step: next })
      window.history.replaceState(null, '', `#paso-${next + 1}`)
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    [total]
  )

  const markDoneAndNext = () => {
    const nextDone = done.includes(step.id) ? done : [...done, step.id]
    setDone(nextDone)
    writeOnboardingState({ done: nextDone, ...(current === total - 2 ? { dismissed: true } : {}) })
    goTo(current + 1)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'ArrowRight') goTo(current + 1)
      if (event.key === 'ArrowLeft') goTo(current - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, goTo])

  // En móvil la fila de pasos se desplaza: mantener visible el paso activo
  useEffect(() => {
    const nav = pillsRef.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!nav || !active) return
    const offset = active.getBoundingClientRect().left - nav.getBoundingClientRect().left
    nav.scrollTo({ left: nav.scrollLeft + offset - nav.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' })
  }, [current])

  const progress = ((current + 1) / total) * 100
  const isLast = current === total - 1

  return (
    <section ref={topRef} id="primeros-pasos" className="scroll-mt-24 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      {/* Cabecera y progreso */}
      <div className="border-b border-gray-100 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0d9488]">Primeros pasos</p>
          <p className="text-xs font-medium tabular-nums text-gray-500">
            Paso {current + 1} de {total}
          </p>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-gray-100" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current + 1}>
          <div className="h-1.5 rounded-full bg-[#0d9488] transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
        <nav ref={pillsRef} aria-label="Pasos de la guía" className="-mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <ol className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {steps.map((item, index) => {
              const active = index === current
              const isDone = done.includes(item.id)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => goTo(index)}
                    aria-current={active ? 'step' : undefined}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : isDone
                          ? 'border-[#90EBD6] bg-[#90EBD6]/15 text-[#0d9488]'
                          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span aria-hidden>{isDone && !active ? '✓' : item.emoji}</span>
                    {item.short}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
      </div>

      {/* Contenido del paso */}
      <div
        className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[260px_1fr] lg:gap-8"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return
          const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current
          touchStart.current = null
          if (Math.abs(delta) < 70) return
          goTo(current + (delta < 0 ? 1 : -1))
        }}
      >
        <div className="flex items-start justify-center lg:pt-2">{step.id === 'listo' ? <DoneVisual done={done} steps={steps} /> : step.visual}</div>

        <div key={step.id} className="min-w-0 space-y-5 motion-safe:animate-[section-text-in_.25s_ease-out]">
          <div>
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
              <span aria-hidden className="mr-2">
                {step.emoji}
              </span>
              {step.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 sm:text-base">{step.intro}</p>
          </div>

          {step.body}

          {step.definitions && step.definitions.length > 0 && (
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">📚 Definiciones</p>
              <dl className="space-y-2.5">
                {step.definitions.map((definition) => (
                  <div key={definition.term}>
                    <dt className="text-sm font-semibold text-gray-900">{definition.term}</dt>
                    <dd className="text-sm leading-relaxed text-gray-600">{definition.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {step.cta && (
            <Link
              href={step.cta.href}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#0d9488] px-4 text-sm font-semibold text-[#0d9488] transition-colors hover:bg-[#90EBD6]/15"
            >
              {step.cta.label} →
            </Link>
          )}
        </div>
      </div>

      {/* Navegación */}
      <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 p-4 sm:px-6">
        <button
          type="button"
          onClick={() => goTo(current - 1)}
          disabled={current === 0}
          className="min-h-[44px] rounded-xl px-4 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100 disabled:invisible"
        >
          ← Anterior
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={() => goTo(0)}
            className="min-h-[44px] rounded-xl px-4 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100"
          >
            Volver al principio
          </button>
        ) : (
          <button
            type="button"
            onClick={markDoneAndNext}
            className="min-h-[44px] rounded-xl bg-[#90EBD6] px-5 text-sm font-semibold text-[#0d9488] shadow-sm transition-colors hover:bg-[#7DD3C1]"
          >
            {current === 0 ? 'Empezar' : 'Hecho, siguiente'} →
          </button>
        )}
      </div>
    </section>
  )
}
