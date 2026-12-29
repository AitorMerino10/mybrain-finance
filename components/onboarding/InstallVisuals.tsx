import type { CSSProperties, ReactNode } from 'react'

/**
 * Pantallas de iPhone para instalar la app. No son fotos: se dibujan con la letra del propio sistema y las medidas
 * de iOS, con la captura real de MyBrain (public/guia/inicio.webp, datos ficticios). Pasos y textos: guía de Apple.
 */
const SYSTEM: CSSProperties = { fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif', letterSpacing: '-0.01em' }
const HOST = 'mybrain-finance.vercel.app'

function Screen({ label, height, children, end = 'both' }: { label: string; height: number; children: ReactNode; end?: 'top' | 'bottom' | 'both' }) {
  const corners = { top: 'rounded-t-[38px] border-b-0', bottom: 'rounded-b-[38px] border-t-0', both: 'rounded-[38px]' }[end]
  return (
    <div role="img" aria-label={label} className={`relative mx-auto w-full max-w-[290px] overflow-hidden border-[7px] border-[#0b0b0d] bg-white ${corners}`} style={{ ...SYSTEM, height }}>
      <div aria-hidden className="absolute inset-0">
        {children}
      </div>
    </div>
  )
}

/** Marca dónde hay que tocar */
const Target = ({ className }: { className: string }) => <span className={`absolute z-20 ring-[3px] ring-[#ff3b30] ${className}`} />

const Page = ({ dim = false, position = 'top' }: { dim?: boolean; position?: string }) => (
  <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/guia/inicio.webp" alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
    {dim && <span className="absolute inset-0 bg-black/30" />}
  </>
)

const Svg = ({ size = 20, children, color = 'currentColor' }: { size?: number; children: ReactNode; color?: string }) => (
  <svg width={size} height={size} className="shrink-0" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
)
const ShareIcon = (props: { size?: number; color?: string }) => (
  <Svg {...props}>
    <path d="M12 15V3.5M8.5 6.5 12 3l3.5 3.5M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16" />
  </Svg>
)
const AddSquare = (props: { size?: number }) => (
  <Svg {...props}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M12 8.5v7M8.5 12h7" />
  </Svg>
)
const Book = (props: { size?: number; color?: string }) => (
  <Svg {...props}>
    <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Zm0 0V20" />
  </Svg>
)
const Tabs = (props: { size?: number; color?: string }) => (
  <Svg {...props}>
    <rect x="4" y="8" width="12" height="12" rx="2.5" />
    <path d="M8 8V6.5A2.5 2.5 0 0 1 10.5 4h7A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H16" />
  </Svg>
)
const Star = (props: { size?: number }) => (
  <Svg {...props}>
    <path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5L12 16.3 7 19l1.1-5.5L4 9.7 9.6 9 12 4Z" />
  </Svg>
)

const glass = 'bg-white/80 shadow-[0_2px_14px_rgba(0,0,0,0.18)] backdrop-blur-md'

/** iOS 26 y posteriores: barra flotante, con Compartir dentro del menú «···» */
export function SafariMenuVisual() {
  return (
    <Screen label="Safari con el menú de tres puntos abierto y la opción Compartir señalada" height={310} end="bottom">
      <Page position="center 35%" />
      <div className={`absolute bottom-[66px] right-3 w-[205px] rounded-[24px] py-2 text-[14px] text-black ${glass}`} style={{ background: 'rgba(250,250,252,.95)' }}>
        <div className="relative flex items-center gap-3 px-4 py-2">
          <ShareIcon size={19} /> Compartir
          <Target className="inset-x-1.5 inset-y-0 rounded-[14px]" />
        </div>
        {[
          [<Book key="a" size={19} />, 'Añadir a marcadores'],
          [<Star key="b" size={19} />, 'Marcadores'],
          [<AddSquare key="c" size={19} />, 'Nueva pestaña'],
          [<Tabs key="d" size={19} />, 'Todas las pestañas'],
        ].map(([icon, text]) => (
          <div key={text as string} className="flex items-center gap-3 whitespace-nowrap px-4 py-2">
            {icon} {text}
          </div>
        ))}
      </div>
      <div className="absolute inset-x-3 bottom-4 flex items-center gap-2 text-black">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${glass}`}>
          <Svg size={19}>
            <path d="m14.5 5-7 7 7 7" />
          </Svg>
        </span>
        <span className={`flex h-10 min-w-0 flex-1 items-center justify-center rounded-full px-3 text-[12px] ${glass}`}>
          <span className="truncate">{HOST}</span>
        </span>
        <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${glass}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
          <Target className="-inset-0.5 rounded-full" />
        </span>
      </div>
    </Screen>
  )
}

/** Hasta iOS 18: Compartir está en el centro de la barra de abajo */
export function SafariToolbarVisual() {
  return (
    <Screen label="Barra inferior de Safari con el botón Compartir señalado" height={250} end="bottom">
      <Page position="center 35%" />
      <div className="absolute inset-x-0 bottom-0 border-t border-black/10 bg-[#f7f7f8] px-3 pb-5 pt-2">
        <div className="flex h-10 items-center justify-center rounded-xl bg-white text-[13px] text-black shadow-[0_1px_5px_rgba(0,0,0,0.15)]">
          <span className="mr-1 text-[10px]">🔒</span> {HOST}
        </div>
        <div className="mt-3 flex items-center justify-between px-2 text-[#007aff]">
          <Svg size={23}>
            <path d="m14.5 5-7 7 7 7" />
          </Svg>
          <Svg size={23} color="#c7c7cc">
            <path d="m9.5 5 7 7-7 7" />
          </Svg>
          <span className="relative">
            <ShareIcon size={24} />
            <Target className="-inset-2 rounded-full" />
          </span>
          <Book size={24} />
          <Tabs size={23} />
        </div>
      </div>
    </Screen>
  )
}

const AppIcon = ({ size }: { size: number }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/icono/180?v=4" alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: size * 0.225 }} className="shrink-0 shadow-[0_0_0_0.5px_rgba(0,0,0,0.12)]" />
)

export function ShareSheetVisual() {
  return (
    <Screen label="Menú Compartir con la opción Añadir a pantalla de inicio señalada" height={330} end="bottom">
      <Page dim />
      <div className="absolute inset-x-0 bottom-0 top-10 rounded-t-[22px] bg-[#f2f2f7] px-3 pt-3 text-black">
        <div className="flex items-center gap-2.5 pb-3">
          <AppIcon size={38} />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold leading-tight">MyBrain</p>
            <p className="truncate text-[12px] text-[#8a8a8e]">{HOST}</p>
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e3e3e8] text-[12px] font-semibold text-[#6b6b70]">✕</span>
        </div>
        <div className="overflow-hidden rounded-[14px] bg-white text-[14px]">
          {[
            ['Copiar', <Tabs key="1" size={19} />],
            ['Añadir a la lista de lectura', <Book key="2" size={19} />],
            ['Añadir a marcadores', <Star key="3" size={19} />],
          ].map(([text, icon]) => (
            <div key={text as string} className="flex h-10 items-center justify-between border-b border-black/10 px-3.5">
              {text} {icon}
            </div>
          ))}
          <div className="relative flex h-11 items-center justify-between px-3.5 font-medium">
            Añadir a pantalla de inicio <AddSquare size={20} />
            <Target className="inset-[3px] rounded-[11px]" />
          </div>
        </div>
        <div className="mt-3 flex h-10 items-center rounded-t-[14px] bg-white px-3.5 text-[14px]">Marcación</div>
      </div>
    </Screen>
  )
}

export function AddDialogVisual() {
  return (
    <Screen label="Ventana Añadir a pantalla de inicio con Abrir como app web activado y el botón Añadir señalado" height={250} end="top">
      <span className="absolute inset-0 bg-[#f2f2f7]" />
      <div className="absolute inset-x-0 top-0 px-3 pt-5 text-black">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#007aff]">Cancelar</span>
          <strong className="whitespace-nowrap text-[13px]">Pantalla de inicio</strong>
          <span className="relative px-1 font-semibold text-[#007aff]">
            Añadir
            <Target className="-inset-x-1 -inset-y-1.5 rounded-full" />
          </span>
        </div>
        <div className="mt-6 flex items-center gap-3 rounded-[14px] bg-white p-3">
          <AppIcon size={52} />
          <div className="min-w-0 flex-1">
            <p className="border-b border-black/10 pb-1.5 text-[15px]">MyBrain</p>
            <p className="truncate pt-1.5 text-[12px] text-[#8a8a8e]">https://{HOST}</p>
          </div>
        </div>
        <div className="mt-4 flex h-12 items-center justify-between rounded-[14px] bg-white px-3.5 text-[14px]">
          Abrir como app web
          <span className="flex h-[27px] w-[46px] items-center justify-end rounded-full bg-[#34c759] p-0.5">
            <span className="h-[23px] w-[23px] rounded-full bg-white shadow" />
          </span>
        </div>
      </div>
    </Screen>
  )
}

export function HomeScreenVisual() {
  const apps: Array<[string, string, string]> = [
    ['☀️', 'Tiempo', 'linear-gradient(#3f8ef0,#7cc4fb)'],
    ['🗺️', 'Mapas', '#e9f3e4'],
    ['📷', 'Cámara', '#d9d9de'],
  ]
  return (
    <Screen label="Pantalla de inicio del iPhone con el icono de MyBrain señalado" height={190} end="bottom">
      <span className="absolute inset-0" style={{ background: 'linear-gradient(160deg,#27566b,#4f8f8b 55%,#e2b487)' }} />
      <div className="absolute inset-x-4 top-5 grid grid-cols-4 gap-3 text-center text-[11px] text-white">
        {apps.map(([emoji, name, background]) => (
          <div key={name}>
            <span className="mx-auto flex h-[50px] w-[50px] items-center justify-center rounded-[12px] text-[26px]" style={{ background }}>
              {emoji}
            </span>
            <span className="mt-1.5 block">{name}</span>
          </div>
        ))}
        <div>
          <span className="relative mx-auto block h-[50px] w-[50px]">
            <AppIcon size={50} />
            <Target className="-inset-[5px] rounded-[17px]" />
          </span>
          <span className="mt-1.5 block">MyBrain</span>
        </div>
      </div>
      <span className="absolute inset-x-3 bottom-3 h-[66px] rounded-[26px] bg-white/25" />
    </Screen>
  )
}

/** Chrome en Android: menú de tres puntos arriba a la derecha */
export function ChromeMenuVisual() {
  return (
    <Screen label="Menú de Chrome con la opción Instalar aplicación señalada" height={320} end="top">
      <Page />
      <div className="absolute inset-x-0 top-0 bg-[#f1f3f4] px-2.5 pb-2 pt-4" style={{ fontFamily: 'Roboto, sans-serif' }}>
        <div className="flex items-center gap-2 text-[12px] text-[#3c4043]">
          <span className="flex h-9 min-w-0 flex-1 items-center rounded-full bg-white px-3">
            <span className="truncate">{HOST}</span>
          </span>
          <span className="relative px-2 text-lg font-bold">
            ⋮
            <Target className="-inset-0.5 rounded-full" />
          </span>
        </div>
      </div>
      <div className="absolute right-2 top-14 w-[190px] rounded-lg bg-white py-1.5 text-[14px] text-[#202124] shadow-xl" style={{ fontFamily: 'Roboto, sans-serif' }}>
        {['Nueva pestaña', 'Historial', 'Descargas', 'Marcadores'].map((text) => (
          <p key={text} className="px-4 py-2">
            {text}
          </p>
        ))}
        <p className="relative px-4 py-2 font-medium">
          Instalar aplicación
          <Target className="inset-x-1.5 inset-y-0 rounded-md" />
        </p>
        <p className="px-4 py-2">Ajustes</p>
      </div>
    </Screen>
  )
}
