'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { averageRating } from '@/lib/gastro/calc'
import { TRIED, WANT, statusLabel } from '@/lib/gastro/constants'
import type { GastroItem, GastroKind } from '@/lib/gastro/types'

// Paleta de Gastro: burdeos oscuro, crema y verde oliva.
export const BODY = "'Hanken Grotesk', system-ui, sans-serif"
/** Títulos: la misma letra, con más peso y algo más junta */
export const DISPLAY = { fontWeight: 600, letterSpacing: '-0.015em' }

export const inputClass =
  'h-12 w-full min-w-0 rounded-lg border border-[#DDD0B8] bg-white px-3.5 text-[16px] text-[#2B1B17] outline-none placeholder:text-[#8A796B] focus:border-[#5C6630] focus:ring-2 focus:ring-[#5C6630]/20'
export const areaClass = inputClass.replace('h-12 ', '') + ' py-3 leading-relaxed'
export const primaryButton =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#5A1620] px-5 text-[16px] font-semibold text-[#FBF6EA] transition-colors hover:bg-[#481018] disabled:opacity-50'
export const softButton =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#DDD0B8] bg-white px-4 text-[15px] font-medium text-[#2B1B17] transition-colors hover:bg-[#F6EFDF] disabled:opacity-50'
export const linkButton = 'inline-flex min-h-[44px] items-center text-[15px] font-medium text-[#5A1620] underline underline-offset-4 disabled:opacity-50'

// Solo la hoja de encima responde a Escape
const openSheets: symbol[] = []

export function Sheet({
  open,
  onClose,
  title,
  wide = false,
  footer,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  wide?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const panelRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<number | null>(null)
  const [drag, setDrag] = useState(0)

  useEffect(() => {
    if (!open) return
    const id = Symbol('hoja')
    openSheets.push(id)
    const before = document.activeElement as HTMLElement | null
    panelRef.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openSheets[openSheets.length - 1] === id) closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      openSheets.splice(openSheets.indexOf(id), 1)
      if (openSheets.length === 0) document.body.style.overflow = ''
      before?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Cerrar" tabIndex={-1} className="absolute inset-0 bg-[rgba(35,10,12,0.5)]" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#FBF6EA] text-[#2B1B17] shadow-2xl outline-none sm:max-h-[90dvh] sm:rounded-2xl ${wide ? 'max-w-4xl' : 'max-w-lg'}`}
        style={{ fontFamily: BODY, ...(drag > 0 ? { transform: `translateY(${drag}px)` } : {}) }}
      >
        {/* Arrastrar la cabecera hacia abajo también cierra */}
        <div
          className="relative z-10 flex touch-none items-start justify-between gap-3 px-5 pb-3 pt-7 sm:px-7 sm:pt-5"
          onTouchStart={(event) => (dragRef.current = event.touches[0].clientY)}
          onTouchMove={(event) => dragRef.current != null && setDrag(Math.max(0, event.touches[0].clientY - dragRef.current))}
          onTouchEnd={() => {
            dragRef.current = null
            setDrag(0)
            if (drag > 70) onClose()
          }}
          onTouchCancel={() => {
            dragRef.current = null
            setDrag(0)
          }}
        >
          <span className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-[#D3C4A6] sm:hidden" aria-hidden />
          <h2 className="min-w-0 break-words text-[25px] leading-[1.15]" style={DISPLAY}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            // En el móvil se cierra al levantar el dedo, sin esperar al clic que simula el navegador
            onTouchEnd={(event) => {
              event.preventDefault()
              event.stopPropagation()
              dragRef.current = null
              onClose()
            }}
            aria-label="Cerrar"
            className="-mr-2 -mt-2 flex h-12 w-12 shrink-0 touch-manipulation items-center justify-center rounded-full bg-[#EFE5D0] hover:bg-[#E5D8BC]"
          >
            <Icon name="close" className="pointer-events-none h-5 w-5" />
          </button>
        </div>
        <div className={`flex-1 overflow-y-auto overscroll-contain px-5 sm:px-7 ${footer ? 'pb-6' : 'pb-[max(1.75rem,env(safe-area-inset-bottom))]'}`}>{children}</div>
        {footer && <div className="border-t border-[#E5DAC5] bg-[#FBF6EA] px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-7">{footer}</div>}
      </div>
    </div>
  )
}

const ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  recipe: 'M4 11h16M5 11v5a4 4 0 004 4h6a4 4 0 004-4v-5M2 13h3M19 13h3M9 7c0-1.5 1.5-1.5 1.5-3M13.5 7c0-1.5 1.5-1.5 1.5-3',
  wine: 'M7 3h10l-.6 6.2A4.5 4.5 0 0112 13.5a4.5 4.5 0 01-4.4-4.3L7 3zM12 13.5V21M8.5 21h7M7.4 7.5h9.2',
  restaurant: 'M7 3v18M4 3v5a3 3 0 006 0V3M17 21v-7M17 14c-2 0-3-1.8-3-5.2C14 5.5 15.2 3 17 3v11z',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5',
  camera: 'M4 8h3l1.5-2.5h7L17 8h3v11H4zM12 16.5a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l4.5 4.5',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  chevron: 'M9 5l7 7-7 7',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
}
export type IconName = keyof typeof ICONS

export function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  return (
    <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  )
}

export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[15px] transition-colors ${
        active ? 'border-[#5C6630] bg-[#5C6630] font-semibold text-white' : 'border-[#DDD0B8] bg-white text-[#2B1B17] hover:bg-[#F6EFDF]'
      }`}
    >
      {children}
    </button>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === WANT ? 'bg-white text-[#5C6630] ring-1 ring-inset ring-[#5C6630]' : status === TRIED ? 'bg-[#5C6630] text-white' : 'bg-[#E7E9D2] text-[#3E4520]'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-medium leading-none ${tone}`}>{statusLabel(status)}</span>
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[15px] font-semibold">{label}</span>
      {children}
      {hint && <span className="text-[14px] leading-snug text-[#6E5D52]">{hint}</span>}
    </label>
  )
}

/** Como Field, para grupos con varios botones dentro. */
export function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-2">
      <span className="text-[15px] font-semibold">{label}</span>
      {children}
      {hint && <span className="text-[14px] leading-snug text-[#6E5D52]">{hint}</span>}
    </div>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-lg bg-[#F8E1D6] px-4 py-3 text-[15px] text-[#7A2412]">
      {children}
    </p>
  )
}

const STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z'

export function Stars({ value, onChange, label = 'Nota' }: { value: number | null; onChange: (value: number | null) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="-ml-2 flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} de 5`}
          aria-pressed={value === n}
          onClick={() => onChange(value === n ? null : n)}
          className="flex h-12 w-12 items-center justify-center"
        >
          <svg className="h-8 w-8" viewBox="0 0 24 24" fill={value != null && n <= value ? '#A8741A' : 'none'} stroke={value != null && n <= value ? '#A8741A' : '#9C8B7A'} strokeWidth={1.5} strokeLinejoin="round" aria-hidden>
            <path d={STAR} />
          </svg>
        </button>
      ))}
    </div>
  )
}

export function Rating({ value }: { value: number | null }) {
  if (value == null) return null
  const text = value.toLocaleString('es-ES', { maximumFractionDigits: 1 })
  return (
    <span className="inline-flex items-center gap-1 font-semibold tabular-nums" aria-label={`Nota ${text} de 5`}>
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="#A8741A" aria-hidden>
        <path d={STAR} />
      </svg>
      {text}
    </span>
  )
}

export const ItemRating = ({ item }: { item: GastroItem }) => <Rating value={averageRating(item)} />

export function Cover({ url, kind, alt, className = '' }: { url: string | null; kind: GastroKind; alt: string; className?: string }) {
  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-[#EFE5D0] text-[#A08D75] ${className}`} aria-hidden>
        <Icon name={kind} className="h-10 w-10" />
      </div>
    )
  }
  // La botella se ve entera; platos y sitios llenan el hueco
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading="lazy" className={`bg-[#EFE5D0] ${kind === 'wine' ? 'object-contain' : 'object-cover'} ${className}`} />
  )
}

/** Pide confirmar en el mismo sitio, sin ventana del navegador. */
export function DeleteButton({ label, question, onConfirm }: { label: string; question: string; onConfirm: () => Promise<void> }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  if (!asking) {
    return (
      <button type="button" className={`${linkButton} !text-[#8A2F1C]`} onClick={() => setAsking(true)}>
        {label}
      </button>
    )
  }
  return (
    <div role="alertdialog" aria-label={question} className="flex flex-wrap items-center gap-3 rounded-lg bg-[#F8E1D6] px-4 py-3">
      <p className="min-w-[180px] flex-1 text-[15px]">{error ? 'No se ha podido borrar. Prueba otra vez.' : question}</p>
      <button type="button" className={softButton} disabled={busy} onClick={() => setAsking(false)}>
        No
      </button>
      <button
        type="button"
        disabled={busy}
        className="inline-flex min-h-[44px] items-center rounded-lg bg-[#8A2F1C] px-4 text-[15px] font-semibold text-white disabled:opacity-50"
        onClick={async () => {
          setBusy(true)
          setError(false)
          try {
            await onConfirm()
          } catch {
            setError(true)
            setBusy(false)
          }
        }}
      >
        {busy ? 'Borrando…' : 'Sí, borrar'}
      </button>
    </div>
  )
}

/** Foto a pantalla completa */
export function Lightbox({ url, onClose }: { url: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!url) return
    const id = Symbol('foto')
    openSheets.push(id)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && openSheets[openSheets.length - 1] === id && onClose()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      openSheets.splice(openSheets.indexOf(id), 1)
    }
  }, [url, onClose])
  if (!url) return null
  return (
    <button type="button" onClick={onClose} aria-label="Cerrar foto" className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Foto en grande" className="max-h-full max-w-full object-contain" />
    </button>
  )
}
