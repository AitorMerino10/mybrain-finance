'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Instrument, InstrumentKind } from '@/lib/investments/types'
import { updateInstrument } from '@/lib/investments/mutations'
import { KINDS } from './CaptureSheet'
import { Field, Sheet, inputClass, primaryButton } from './ui'

/** Editar los datos de una inversión: nombre, tipo, ISIN, ticker, coste anual y plan. */
export function InstrumentSheet({ instrument, onClose }: { instrument: Instrument | null; onClose: () => void }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<InstrumentKind>('stock')
  const [isin, setIsin] = useState('')
  const [ticker, setTicker] = useState('')
  const [ter, setTer] = useState('')
  const [plan, setPlan] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!instrument) return
    setName(instrument.name)
    setKind(instrument.kind)
    setIsin(instrument.isin ?? '')
    setTicker(instrument.ticker ?? '')
    setTer(instrument.terPct != null ? String(instrument.terPct).replace('.', ',') : '')
    setPlan(instrument.plan ?? '')
    setError(null)
  }, [instrument])

  const save = async () => {
    if (!instrument) return
    if (!name.trim()) return setError('Falta el nombre.')
    const terNum = ter.trim() ? Number(ter.trim().replace(',', '.')) : null
    if (terNum != null && !Number.isFinite(terNum)) return setError('El coste anual no es un número.')
    setSaving(true)
    setError(null)
    try {
      await updateInstrument(instrument.id, {
        name: name.trim(),
        kind,
        isin: isin.trim().toUpperCase() || null,
        ticker: ticker.trim().toUpperCase() || null,
        terPct: terNum,
        plan: plan.trim() || null,
      })
      onClose()
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={instrument != null} onClose={onClose} title="Editar inversión">
      <div className="flex flex-col gap-4 pb-2">
        <Field label="Nombre">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Tipo de inversión">
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as InstrumentKind)}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ISIN">
            <input className={inputClass} value={isin} onChange={(e) => setIsin(e.target.value)} />
          </Field>
          <Field label="Ticker">
            <input className={inputClass} value={ticker} onChange={(e) => setTicker(e.target.value)} />
          </Field>
        </div>
        <Field label="Coste anual del fondo (%)" hint="El TER o gastos corrientes. Déjalo vacío en acciones.">
          <input inputMode="decimal" className={inputClass} value={ter} onChange={(e) => setTer(e.target.value)} />
        </Field>
        <Field label="Plan">
          <input className={inputClass} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="Qué queremos hacer con ella" />
        </Field>
        {error && <p className="text-sm text-[#A3442F]">{error}</p>}
        <button type="button" className={primaryButton} disabled={saving} onClick={save}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </Sheet>
  )
}
