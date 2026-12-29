'use client'

import { useState, type ReactNode } from 'react'
import type { GuideFacts } from '@/lib/onboarding'

export type StepProps = {
  idFamily: string
  idUser: string
  android: boolean
  /** Ha guardado algo: se vuelve a comprobar y, si está completo, pasa al siguiente. null si no se pudo comprobar */
  onSaved: () => Promise<GuideFacts | null>
  /** Lo da por hecho la persona */
  onConfirm: () => void
  onSkip: () => void
}

/** Botones fijos abajo, siempre a mano */
export function Footer({ label, onClick, disabled, busy, error, onSkip }: { label: string; onClick: () => void; disabled?: boolean; busy?: boolean; error?: string | null; onSkip?: () => void }) {
  return (
    <div className="sticky bottom-0 mt-auto bg-white pb-[calc(env(safe-area-inset-bottom)+10px)] pt-3">
      {error && (
        <p role="alert" className="mb-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className="min-h-[52px] w-full rounded-2xl bg-[#0d9488] px-5 font-semibold text-white transition-colors hover:bg-teal-700 disabled:bg-gray-200 disabled:text-gray-500"
      >
        {busy ? 'Guardando…' : label}
      </button>
      {onSkip && (
        <button type="button" onClick={onSkip} disabled={busy} className="mt-1 min-h-[44px] w-full text-sm font-medium text-gray-500">
          Omitir
        </button>
      )}
    </div>
  )
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors ${on ? 'border-[#0d9488] bg-[#0d9488] text-white' : 'border-gray-200 text-gray-700'}`}
    >
      {children}
    </button>
  )
}

/** Guarda mostrando el estado del botón y el error si falla */
export function useSaving() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error && err.message ? err.message : fallback)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, save }
}
