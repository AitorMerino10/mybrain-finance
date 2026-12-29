'use client'

import { useEffect, useState, type ReactNode } from 'react'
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
  /** Al repasarlo ya hecho, sustituye a los botones del paso */
  footer?: ReactNode
}

/** Botones fijos abajo, siempre a mano */
export function Footer({ label, onClick, disabled, busy, error, onSkip, skipLabel = 'Omitir', note }: { label: string; onClick: () => void; disabled?: boolean; busy?: boolean; error?: string | null; onSkip?: () => void; skipLabel?: string; note?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-30 mt-auto bg-white pb-[calc(env(safe-area-inset-bottom)+10px)] pt-3">
      {note}
      {error && (
        <p role="alert" className="mb-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="lg:flex lg:flex-row-reverse lg:items-center lg:gap-4">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className="min-h-[52px] w-full rounded-2xl lg:w-auto lg:min-w-[280px] bg-[#0d9488] px-5 font-semibold text-white transition-colors hover:bg-teal-700 disabled:bg-gray-200 disabled:text-gray-500"
      >
        {busy ? 'Guardando…' : label}
      </button>
      {onSkip && (
        <button type="button" onClick={onSkip} disabled={busy} className="mt-1 min-h-[44px] w-full text-sm font-medium text-gray-500 hover:text-gray-900 lg:mt-0 lg:w-auto lg:px-4">
          {skipLabel}
        </button>
      )}
      </div>
    </div>
  )
}

/** Explicación corta de una palabra de la app */
export function Explain({ children }: { children: ReactNode }) {
  return <div className="mb-4 rounded-2xl bg-[#90EBD6]/20 p-4 text-sm leading-relaxed text-gray-800 lg:text-base">{children}</div>
}

/** En ordenador, los pasos del iPhone no se pueden hacer: se dice cómo seguir desde el móvil */
export function OnPhoneNote() {
  return (
    <div className="hidden lg:block">
      <Explain>
        <strong>Esto se hace en el móvil.</strong> Abre {typeof window === 'undefined' ? 'MyBrain' : window.location.host} en su navegador, entra con tu cuenta y ve a Configuración › Ayuda: tus pasos se guardan.
      </Explain>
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

/** Lee lo que necesita el paso al abrirlo */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    load().then(
      (value) => alive && setData(value),
      () => alive && setFailed(true)
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { data, failed }
}

export const Waiting = ({ failed }: { failed: boolean }) => (
  <p className="py-10 text-center text-gray-500">{failed ? 'No se ha podido cargar. Sal de la guía y vuelve a entrar.' : 'Cargando…'}</p>
)

export const amountInput = (value: string) => value.replace(/[^\d.,]/g, '')

/** Botón «+ …» que se convierte en un campo para escribir un nombre */
export function AddName({ label, placeholder, onAdd, className = '' }: { label: string; placeholder: string; onAdd: (name: string) => string | null; className?: string }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`min-h-[40px] rounded-full border border-dashed border-[#0d9488] px-3.5 text-sm font-semibold text-[#0d9488] ${className}`}>
        + {label}
      </button>
    )
  }
  const add = () => {
    if (!name.trim()) return
    const problem = onAdd(name.trim())
    setError(problem)
    if (problem) return
    setName('')
    setOpen(false)
  }
  return (
    <form
      className="w-full"
      onSubmit={(event) => {
        event.preventDefault()
        add()
      }}
    >
      <div className="flex gap-2">
        <input
          autoFocus
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
          aria-label={placeholder}
          placeholder={placeholder}
          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 text-base text-gray-900 focus:border-[#0d9488] focus:outline-none"
        />
        <button type="submit" disabled={!name.trim()} className="min-h-[44px] rounded-xl bg-[#0d9488] px-4 text-sm font-semibold text-white disabled:bg-gray-200 disabled:text-gray-500">
          Añadir
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </form>
  )
}
