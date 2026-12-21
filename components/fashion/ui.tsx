'use client'

import { useEffect, type ReactNode } from 'react'
import { FASHION_COLORS, priceLabel } from '@/lib/fashion/constants'
import type { FashionCategory, FashionColor, PriceTier } from '@/lib/fashion/types'

// Paleta de Ropa: crema rosado, ciruela suave para el texto y rosa viejo para los botones.
export const DISPLAY = "'Cormorant Garamond', 'Cormorant', Georgia, serif"
export const BODY = "'Jost', system-ui, sans-serif"

export const inputClass =
  'h-12 w-full rounded-2xl border border-[#EAD9DC] bg-white px-4 text-[16px] text-[#43303A] outline-none placeholder:text-[#927D87] focus:border-[#C98A9B] focus:ring-4 focus:ring-[#F9DEE3]'

export const primaryButton =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#96475E] px-7 text-[16px] font-medium text-white transition-colors hover:bg-[#833C51] disabled:opacity-50'

export const softButton =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#EAD9DC] bg-white px-5 text-[15px] text-[#43303A] transition-colors hover:bg-[#FBF0F1] disabled:opacity-50'

export const cardClass = 'rounded-[26px] bg-white shadow-[0_10px_30px_-18px_rgba(125,48,70,0.35)] ring-1 ring-[#F3E6E8]'

export function CategoryTag({ category }: { category: Pick<FashionCategory, 'name' | 'color'> }) {
  const c = FASHION_COLORS[category.color]
  return (
    <span className="inline-flex items-center rounded-full px-3 py-1 text-[13px]" style={{ background: c.bg, color: c.fg }}>
      {category.name}
    </span>
  )
}

export function PriceTag({ tiers }: { tiers: PriceTier[] }) {
  if (tiers.length === 0) return null
  return (
    <span className="inline-flex items-center rounded-full border border-[#EAD9DC] px-3 py-1 text-[13px] text-[#6B5560]">
      Precio {priceLabel(tiers).toLowerCase()}
    </span>
  )
}

/** Botón redondeado que se marca; con `color` usa el pastel de la categoría. */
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
  const c = color ? FASHION_COLORS[color] : null
  const style = active
    ? c
      ? { background: c.pin, color: c.fg, borderColor: c.fg }
      : { background: '#96475E', color: '#FFFFFF', borderColor: '#96475E' }
    : c
      ? { background: c.bg, color: c.fg, borderColor: 'transparent' }
      : { background: '#FFFFFF', color: '#43303A', borderColor: '#EAD9DC' }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[15px] transition-colors ${active ? 'font-medium' : ''}`}
      style={style}
    >
      {active && (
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
      <span className="text-[15px] font-medium text-[#43303A]">{title}</span>
      {children}
      {hint && <span className="text-[13px] text-[#7A636E]">{hint}</span>}
    </div>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-2xl bg-[#FCE9E4] px-4 py-3 text-[15px] text-[#8A2F1C]">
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
      <button type="button" aria-label="Cerrar" tabIndex={-1} className="absolute inset-0 bg-[rgba(67,48,58,0.38)]" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[30px] bg-[#FDF8F6] text-[#43303A] shadow-2xl sm:rounded-[30px]" style={{ fontFamily: BODY }}>
        <div className="flex items-start justify-between gap-3 px-6 pb-3 pt-5">
          <h2 className="min-w-0 break-words text-[32px] font-semibold leading-[1.05]" style={{ fontFamily: DISPLAY }}>
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-3 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[#F9DEE3]">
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
