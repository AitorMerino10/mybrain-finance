import type { ReactNode } from 'react'

export type Platform = 'ios' | 'android'

/** Marco de móvil para las ilustraciones de la guía. */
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

export function NumberedList({ items }: { items: ReactNode[] }) {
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

export function Tip({ children, tone = 'teal' }: { children: ReactNode; tone?: 'teal' | 'amber' }) {
  const styles = tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-[#90EBD6]/50 bg-[#90EBD6]/10 text-gray-700'
  return <div className={`rounded-xl border p-3 text-sm leading-relaxed ${styles}`}>{children}</div>
}

export function InstallVisual({ platform }: { platform: Platform }) {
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

export function ShortcutVisual() {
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

export function WidgetVisual() {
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
