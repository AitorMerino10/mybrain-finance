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
