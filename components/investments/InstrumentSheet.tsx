'use client'

import { useEffect, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { Instrument, KindDef } from '@/lib/investments/types'
import { updateInstrument } from '@/lib/investments/mutations'
import { Field, Sheet, inputClass, primaryButton } from './ui'

/** Editar los datos de una inversión: nombre, tipo, ISIN, ticker, coste anual, de dónde sale el precio y plan. */
export function InstrumentSheet({ instrument, kinds, onClose }: { instrument: Instrument | null; kinds: KindDef[]; onClose: () => void }) {
  const section = useSectionRefresh()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<string>('')
  const [isin, setIsin] = useState('')
  const [ticker, setTicker] = useState('')
  const [ter, setTer] = useState('')
  const [symbol, setSymbol] = useState('')
  const [interest, setInterest] = useState('')
  const [plan, setPlan] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!instrument) return
    setName(instrument.name)
    setKind(instrument.kindId)
    setIsin(instrument.isin ?? '')
    setTicker(instrument.ticker ?? '')
    setTer(instrument.terPct != null ? String(instrument.terPct).replace('.', ',') : '')
    setSymbol(instrument.priceSymbol ?? '')
    setInterest(instrument.interestPct != null ? String(instrument.interestPct).replace('.', ',') : '')
    setPlan(instrument.plan ?? '')
    setError(null)
  }, [instrument])

  const save = async () => {
    if (!instrument) return
    if (!name.trim()) return setError('Falta el nombre.')
    const terNum = ter.trim() ? Number(ter.trim().replace(',', '.')) : null
    if (terNum != null && !Number.isFinite(terNum)) return setError('El coste anual no es un número.')
    const interestNum = interest.trim() ? Number(interest.trim().replace(',', '.')) : null
    if (interestNum != null && !(interestNum >= 0 && interestNum <= 100)) return setError('El interés anual tiene que ser un número entre 0 y 100.')
    setSaving(true)
    setError(null)
    try {
      await updateInstrument(instrument.id, {
        name: name.trim(),
        kindId: kind,
        isin: isin.trim().toUpperCase() || null,
        ticker: ticker.trim().toUpperCase() || null,
        terPct: terNum,
        priceSymbol: symbol.trim() || null,
        interestPct: interestNum,
        plan: plan.trim() || null,
      })
      onClose()
      section.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    } finally {
      setSaving(false)
    }
  }

  const base = kinds.find((k) => k.id === kind)?.base

  return (
    <Sheet open={instrument != null} onClose={onClose} title="Editar inversión">
      <div className="flex flex-col gap-4 pb-2">
        <Field label="Nombre">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Tipo de inversión">
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)}>
            {kinds.map((k) => (
              <option key={k.id} value={k.id}>{k.name}</option>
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
        {base === 'cash_account' ? (
          <Field label="Interés anual (%)" hint="Para estimar el saldo cada día. Si lo cambia el banco, cámbialo aquí.">
            <input inputMode="decimal" className={inputClass} value={interest} onChange={(e) => setInterest(e.target.value)} />
          </Field>
        ) : base !== 'unlisted' ? (
          <Field label="Código en Yahoo Finance" hint="De aquí sale el precio de cada día. Vacío: se usa el ticker o se busca por ISIN.">
            <input className={inputClass} value={symbol} onChange={(e) => setSymbol(e.target.value)} />
          </Field>
        ) : null}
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
