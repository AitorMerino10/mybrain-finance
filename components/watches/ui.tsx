'use client'

import { useEffect } from 'react'
import type { ReactNode } from 'react'

// Paleta "Verde británico": crema, verde inglés oscuro y latón.
export const C = {
  bg: '#F4EFE3',
  surface: '#FBF8F1',
  ink: '#1B2A22',
  muted: '#56645A',
  olive: '#183A2B',
  lume: '#A88442',
  photo: '#E7E0CE',
  line: 'rgba(27,42,34,0.16)',
}

/** Etiquetas pequeñas en mayúsculas espaciadas */
export const MONO = "'IBM Plex Mono', ui-monospace, monospace"
export const DISPLAY = "'Space Grotesk', system-ui, sans-serif"
/** Títulos y nombres (la misma letra de siempre) */
export const SERIF = DISPLAY

export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'olive' | 'lume' | 'solid' | 'dashed' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-[rgba(24,58,43,0.10)] text-[#24382C]',
    olive: 'bg-[rgba(24,58,43,0.16)] text-[#183A2B]',
    lume: 'bg-[rgba(168,132,66,0.16)] text-[#6E5220]',
    solid: 'bg-[#183A2B] text-[#FBF8F1]',
    dashed: 'border border-dashed border-[rgba(27,42,34,0.35)] text-[#56645A]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.1em] ${tones[tone]}`}
      style={{ fontFamily: MONO }}
    >
      {children}
    </span>
  )
}

export function ToggleChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 shrink-0 rounded-full px-4 text-[13px] transition-colors ${
        active
          ? 'border border-[#183A2B] bg-[#183A2B] font-semibold text-[#FBF8F1]'
          : 'border border-[rgba(27,42,34,0.22)] bg-transparent text-[#24382C] hover:bg-[rgba(24,58,43,0.08)]'
      }`}
    >
      {children}
    </button>
  )
}

export function ExternalIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
    </svg>
  )
}

export function WatchIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
      <circle cx="12" cy="12" r="6" />
      <path d="M9 6.5L9.5 2h5l.5 4.5M9 17.5l.5 4.5h5l.5-4.5M12 9.5V12l1.6 1" />
    </svg>
  )
}

export function Photo({ url, alt, height = 'h-36' }: { url: string | null; alt: string; height?: string }) {
  if (url) {
    // Se ve la foto entera (sin recortar) sobre un fondo neutro.
    return (
      <div className={`${height} flex w-full items-center justify-center bg-[#F1EBDD]`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} loading="lazy" className="h-full w-full object-contain" />
      </div>
    )
  }
  return (
    <div className={`${height} flex w-full items-center justify-center gap-2 bg-[#E7E0CE] text-xs text-[#5F6A61]`}>
      <WatchIcon />
      Sin foto
    </div>
  )
}

export function WebLink({ url, label = 'Web' }: { url: string | null; label?: string }) {
  if (!url) return null
  const href = /^https?:\/\//i.test(url) ? url : `https://${url}`
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[rgba(27,42,34,0.22)] px-3 text-xs text-[#1B2A22] hover:bg-[rgba(24,58,43,0.08)]"
    >
      {label}
      <ExternalIcon />
    </a>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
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
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-[rgba(27,42,34,0.45)]" onClick={onClose} />
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-[#F4EFE3] text-[#1B2A22] shadow-2xl sm:rounded-2xl"
        style={{ fontFamily: DISPLAY }}
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="text-[28px] font-semibold leading-tight" style={{ fontFamily: SERIF }}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[rgba(24,58,43,0.1)]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: MONO }}>
        {label}
      </span>
      {children}
      {hint && <span className="text-xs text-[#56645A]">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'h-11 w-full rounded-lg border border-[rgba(27,42,34,0.22)] bg-[#FBF8F1] px-3 text-[15px] text-[#1B2A22] outline-none placeholder:text-[#7C857C] focus:border-[#183A2B] focus:ring-2 focus:ring-[#183A2B]/20'

export const primaryButton =
  'inline-flex h-12 items-center justify-center rounded-full bg-[#183A2B] px-6 text-[14px] font-semibold uppercase tracking-[0.1em] text-[#FBF8F1] disabled:opacity-50'

export const ghostButton =
  'inline-flex h-11 items-center justify-center rounded-full border border-[rgba(27,42,34,0.22)] px-4 text-sm text-[#1B2A22] hover:bg-[rgba(24,58,43,0.08)] disabled:opacity-50'

/** Foto a pantalla completa; se cierra tocando en cualquier sitio. */
export function Lightbox({ url, alt, onClose }: { url: string | null; alt: string; onClose: () => void }) {
  useEffect(() => {
    if (!url) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [url, onClose])
  if (!url) return null
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Cerrar foto"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} className="max-h-full max-w-full object-contain" />
    </button>
  )
}
