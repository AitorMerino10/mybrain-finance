'use client'

import { useEffect } from 'react'
import type { ReactNode } from 'react'
import type { BrokerDef, OperationType } from '@/lib/investments/types'

// Estilo mybrain: gris claro, tarjetas blancas, tinta y menta. El rojo solo para pérdidas, y suave.
export const C = {
  bg: '#EEF1F5',
  card: '#FFFFFF',
  ink: '#121418',
  muted: '#5E636E',
  line: 'rgba(18,20,24,0.10)',
  mint: '#90EBD6',
  mintDark: '#1F7A66',
  up: '#1F9D6B',
  down: '#C4553F',
}

export const DISPLAY = "'Space Grotesk', system-ui, sans-serif"

/** Nombre y color del bróker a partir de su id. */
export const brokerOf = (brokers: BrokerDef[], id: string): BrokerDef => brokers.find((b) => b.id === id) ?? { id, name: '—', color: '#A6AAB2', order: 99 }

export const OP_LABEL: Record<OperationType, string> = {
  buy: 'Compra',
  sell: 'Venta',
  subscription: 'Suscripción',
  redemption: 'Reembolso',
  transfer_in: 'Traspaso entrada',
  transfer_out: 'Traspaso salida',
  dividend: 'Dividendo',
  interest: 'Intereses',
  fee: 'Comisión',
  deposit: 'Ingreso',
  withdrawal: 'Retirada',
}

const eur0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const eur2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct1 = new Intl.NumberFormat('es-ES', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const num = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 4 })

export const fmtEur = (n: number | null | undefined, decimals = false) => (n == null ? '—' : (decimals ? eur2 : eur0).format(n))
export const fmtSigned = (n: number | null | undefined, decimals = false) =>
  n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${(decimals ? eur2 : eur0).format(Math.abs(n))}`
export const fmtPct = (n: number | null | undefined) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${pct1.format(Math.abs(n))}`)
/** Un % sin signo (pesos, costes…). */
export const fmtShare = (n: number | null | undefined, decimals = 1) =>
  n == null || !Number.isFinite(n) ? '—' : new Intl.NumberFormat('es-ES', { style: 'percent', minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n)
export const fmtNum = (n: number | null | undefined) => (n == null ? '—' : num.format(n))
export const fmtDate = (d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('es-ES', opts) : '—'

export const toneOf = (n: number | null | undefined) => (n == null || Math.abs(n) < 0.005 ? C.muted : n > 0 ? C.up : C.down)

export function Card({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-2xl border border-[rgba(18,20,24,0.06)] bg-white p-4 shadow-[0_1px_2px_rgba(18,20,24,0.04)] sm:p-5 ${className}`}>
      {children}
    </section>
  )
}

export function CardTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-semibold text-[#121418]" style={{ fontFamily: DISPLAY }}>{children}</h2>
      {right}
    </div>
  )
}

export function BrokerBadge({ broker }: { broker: BrokerDef }) {
  const color = broker.color
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ color, background: 'rgba(18,20,24,0.06)' }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {broker.name}
    </span>
  )
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'up' | 'down' | 'mint' | 'warn' | 'ink' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-[rgba(18,20,24,0.06)] text-[#3A3F48]',
    up: 'bg-[rgba(31,157,107,0.12)] text-[#16774F]',
    down: 'bg-[rgba(196,85,63,0.10)] text-[#A3442F]',
    mint: 'bg-[rgba(144,235,214,0.45)] text-[#0F5546]',
    warn: 'bg-[rgba(230,160,30,0.16)] text-[#8A5A00]',
    ink: 'bg-[#121418] text-white',
  }
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>
}

export function ToggleChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 shrink-0 rounded-full px-3.5 text-[13px] transition-colors ${
        active ? 'bg-[#121418] font-semibold text-white' : 'border border-[rgba(18,20,24,0.14)] bg-white text-[#3A3F48] hover:bg-[#F7F7F5]'
      }`}
    >
      {children}
    </button>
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
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-[rgba(18,20,24,0.5)]" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-[#EEF1F5] text-[#121418] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="text-[22px] font-semibold leading-tight" style={{ fontFamily: DISPLAY }}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-black/5">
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
      <span className="text-[12px] font-medium text-[#5E636E]">{label}</span>
      {children}
      {hint && <span className="text-xs text-[#5E636E]">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'h-11 w-full rounded-xl border border-[rgba(18,20,24,0.14)] bg-white px-3 text-[15px] text-[#121418] outline-none placeholder:text-[#9AA0AA] focus:border-[#121418] focus:ring-2 focus:ring-[#90EBD6]/60'

export const primaryButton =
  'inline-flex h-12 items-center justify-center rounded-full bg-[#121418] px-6 text-[14px] font-semibold text-white disabled:opacity-50'

export const ghostButton =
  'inline-flex h-10 items-center justify-center rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-4 text-sm text-[#121418] hover:bg-[#F7F7F5] disabled:opacity-50'

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-[rgba(18,20,24,0.18)] p-4 text-center text-sm text-[#5E636E]">{children}</p>
}
