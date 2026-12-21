'use client'

import { useEffect, type ReactNode } from 'react'
import { FASHION_COLORS, priceLabel } from '@/lib/fashion/constants'
import type { FashionCategory, FashionColor, PriceTier } from '@/lib/fashion/types'

// Paleta de Ropa: amarillo y naranja suaves, texto casi negro y naranja tostado para los botones.
export const DISPLAY = "'Bodoni Moda', 'Didot', Georgia, serif"
export const BODY = "'Hanken Grotesk', system-ui, sans-serif"

export const inputClass =
  'h-12 w-full rounded-lg border border-[#E4D7C1] bg-white px-4 text-[16px] text-[#2B211A] outline-none placeholder:text-[#85735F] focus:border-[#DE9A5B] focus:ring-2 focus:ring-[#FBE9C4]'

export const primaryButton =
  'inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#A9470F] px-6 text-[16px] font-medium text-white transition-colors hover:bg-[#8F3D0E] disabled:opacity-50'

export const softButton =
  'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#E4D7C1] bg-white px-4 text-[15px] text-[#2B211A] transition-colors hover:bg-[#FDF5E3] disabled:opacity-50'

export const cardClass = 'rounded-xl bg-white ring-1 ring-[#EDE3D1]'

const Dot = ({ color }: { color: string }) => <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />

export function CategoryTag({ category }: { category: Pick<FashionCategory, 'name' | 'color'> }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[14px] text-[#5F5042]">
      <Dot color={FASHION_COLORS[category.color].pin} />
      {category.name}
    </span>
  )
}

export function PriceTag({ tiers }: { tiers: PriceTier[] }) {
  if (tiers.length === 0) return null
  return <span className="text-[14px] text-[#5F5042]">Precio {priceLabel(tiers).toLowerCase()}</span>
}

/** Botón que se marca; con `color` lleva el punto de la categoría. */
export function Pill({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean
  onClick: () => void
  color?: FashionColor
  children: ReactNode
}) {
  const style = active ? { background: '#2B211A', color: '#FFFFFF', borderColor: '#2B211A' } : { background: '#FFFFFF', color: '#2B211A', borderColor: '#E4D7C1' }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-[15px] transition-colors ${active ? 'font-medium' : ''}`}
      style={style}
    >
      {color && <Dot color={FASHION_COLORS[color].pin} />}
      {active && !color && (
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
      {children}
    </button>
  )
}

/** Título de un grupo de campos (no es <label> porque dentro puede haber varios botones). */
export function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-2">
      <span className="text-[15px] font-medium text-[#2B211A]">{title}</span>
      {children}
      {hint && <span className="text-[13px] text-[#6F5F50]">{hint}</span>}
    </div>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-lg bg-[#FCE9E4] px-4 py-3 text-[15px] text-[#8A2F1C]">
      {children}
    </p>
  )
}

export function PinIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden>
      <path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.4" />
    </svg>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Cerrar" tabIndex={-1} className="absolute inset-0 bg-[rgba(43,33,26,0.38)]" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-2xl bg-[#FFFDF8] text-[#2B211A] shadow-2xl sm:rounded-xl" style={{ fontFamily: BODY }}>
        <div className="flex items-start justify-between gap-3 px-6 pb-3 pt-5">
          <h2 className="min-w-0 break-words text-[28px] font-medium leading-[1.1]" style={{ fontFamily: DISPLAY }}>
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-3 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[#FBE9C4]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  )
}
