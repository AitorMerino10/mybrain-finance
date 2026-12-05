'use client'

import { useEffect } from 'react'
import type { ReactNode } from 'react'

// Paleta "Campo": caqui, oliva y naranja lume.
export const C = {
  bg: '#E4E0D2',
  surface: '#F4F1E8',
  ink: '#1F2418',
  muted: '#555B4A',
  olive: '#3F4E2C',
  lume: '#D9662B',
  photo: '#D3CDB9',
  line: 'rgba(31,36,24,0.16)',
}

export const MONO = "'IBM Plex Mono', ui-monospace, monospace"
export const DISPLAY = "'Space Grotesk', system-ui, sans-serif"

export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'olive' | 'lume' | 'solid' | 'dashed' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-[rgba(63,78,44,0.10)] text-[#2F3A21]',
    olive: 'bg-[rgba(63,78,44,0.16)] text-[#3F4E2C]',
    lume: 'bg-[rgba(217,102,43,0.16)] text-[#9A3F12]',
    solid: 'bg-[#3F4E2C] text-[#F4F1E8]',
    dashed: 'border border-dashed border-[rgba(31,36,24,0.35)] text-[#555B4A]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-1 text-[10.5px] font-medium uppercase tracking-[0.02em] ${tones[tone]}`}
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
      className={`h-9 shrink-0 rounded-lg px-3.5 text-[13px] transition-colors ${
        active
          ? 'border border-[#3F4E2C] bg-[#3F4E2C] font-semibold text-[#F4F1E8]'
          : 'border border-[rgba(31,36,24,0.22)] bg-transparent text-[#2F3A21] hover:bg-[rgba(63,78,44,0.08)]'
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
      <div className={`${height} flex w-full items-center justify-center bg-[#ECE8DC]`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} loading="lazy" className="h-full w-full object-contain" />
      </div>
    )
  }
  return (
    <div className={`${height} flex w-full items-center justify-center gap-2 bg-[#D3CDB9] text-xs text-[#6F6B57]`}>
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
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[rgba(31,36,24,0.22)] px-3 text-xs text-[#1F2418] hover:bg-[rgba(63,78,44,0.08)]"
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
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-[rgba(31,36,24,0.45)]" onClick={onClose} />
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-[#E4E0D2] text-[#1F2418] shadow-2xl sm:rounded-2xl"
        style={{ fontFamily: DISPLAY }}
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[rgba(63,78,44,0.1)]">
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
      <span className="text-[11px] uppercase tracking-[0.06em] text-[#555B4A]" style={{ fontFamily: MONO }}>
        {label}
      </span>
      {children}
      {hint && <span className="text-xs text-[#555B4A]">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'h-11 w-full rounded-lg border border-[rgba(31,36,24,0.22)] bg-[#F4F1E8] px-3 text-[15px] text-[#1F2418] outline-none placeholder:text-[#8A8670] focus:border-[#3F4E2C] focus:ring-2 focus:ring-[#3F4E2C]/20'

export const primaryButton =
  'inline-flex h-12 items-center justify-center rounded-lg bg-[#3F4E2C] px-5 text-[15px] font-semibold text-[#F4F1E8] disabled:opacity-50'

export const ghostButton =
  'inline-flex h-11 items-center justify-center rounded-lg border border-[rgba(31,36,24,0.22)] px-4 text-sm text-[#1F2418] hover:bg-[rgba(63,78,44,0.08)] disabled:opacity-50'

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
