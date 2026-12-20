'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Broker, InstrumentKind, InvestmentData, Operation, OperationType, Position } from '@/lib/investments/types'
import { addInstrument, addOperation, updateOperation, upsertValuation } from '@/lib/investments/mutations'
import { BROKER_LABEL, Field, OP_LABEL, Sheet, ToggleChip, inputClass, primaryButton } from './ui'

const TYPES: OperationType[] = ['buy', 'sell', 'subscription', 'redemption', 'transfer_in', 'transfer_out', 'dividend', 'interest', 'fee', 'deposit', 'withdrawal']
export const KINDS: { value: InstrumentKind; label: string }[] = [
  { value: 'stock', label: 'Acción' },
  { value: 'etf', label: 'ETF' },
  { value: 'index_fund', label: 'Fondo indexado' },
  { value: 'fund', label: 'Fondo de gestión activa' },
  { value: 'money_market', label: 'Monetario' },
  { value: 'fixed_income', label: 'Renta fija' },
  { value: 'cash_account', label: 'Cuenta remunerada' },
  { value: 'unlisted', label: 'Empresa no cotizada' },
]
const NEW = '__new__'

const today = () => new Date().toISOString().slice(0, 10)
const str = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
export type ValuationEdit = { instrumentId: string; broker: Broker; date: string; valueEur: number; quantity: number | null }

export const parseNum = (s: string) => {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return null
  // Acepta 1.234,56 y 1234.56
  const normalized = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normalized)
  return Number.isFinite(n) ? n : NaN
}

export function CaptureSheet({
  open,
  onClose,
  data,
  positions,
  userId,
  editOperation = null,
  editValuation = null,
}: {
  open: boolean
  onClose: () => void
  data: InvestmentData
  positions: Position[]
  userId: string
  editOperation?: Operation | null
  editValuation?: ValuationEdit | null
}) {
  const router = useRouter()
  const [mode, setMode] = useState<'operation' | 'valuation'>('operation')
  const [instrumentId, setInstrumentId] = useState('')
  const [broker, setBroker] = useState<Broker>('trade_republic')
  const [type, setType] = useState<OperationType>('buy')
  const [date, setDate] = useState(today())
  const [quantity, setQuantity] = useState('')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [amount, setAmount] = useState('')
  const [fees, setFees] = useState('')
  const [net, setNet] = useState('')
  const [pnl, setPnl] = useState('')
  const [note, setNote] = useState('')
  const [newName, setNewName] = useState('')
  const [newIsin, setNewIsin] = useState('')
  const [newTicker, setNewTicker] = useState('')
  const [newKind, setNewKind] = useState<InstrumentKind>('stock')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (editOperation) {
      const o = editOperation
      setMode('operation')
      setInstrumentId(o.instrumentId)
      setBroker(o.broker)
      setType(o.type)
      setDate(o.date)
      setQuantity(str(o.quantity))
      setPrice(str(o.price))
      setCurrency(o.priceCurrency ?? 'EUR')
      setAmount(str(o.amountEur))
      setFees(o.feesEur ? str(o.feesEur) : '')
      setNet(str(o.netEur))
      setPnl(str(o.realizedPnlEur))
      setNote(o.note ?? '')
      setError(null)
    } else if (editValuation) {
      const v = editValuation
      setMode('valuation')
      setInstrumentId(v.instrumentId)
      setBroker(v.broker)
      setDate(v.date)
      setQuantity(str(v.quantity))
      setAmount(str(v.valueEur))
      setError(null)
    } else {
      setInstrumentId('')
      setMode('operation')
      setType('buy')
      setDate(today())
      reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editOperation, editValuation])
  const editing = editOperation != null || editValuation != null

  const instruments = useMemo(() => [...data.instruments].sort((a, b) => a.name.localeCompare(b.name)), [data.instruments])
  const isTrade = ['buy', 'sell', 'subscription', 'redemption', 'transfer_in', 'transfer_out'].includes(type)
  const position = positions.find((p) => p.instrument.id === instrumentId && p.broker === broker)

  const reset = () => {
    setQuantity('')
    setPrice('')
    setAmount('')
    setFees('')
    setNet('')
    setPnl('')
    setNote('')
    setNewName('')
    setNewIsin('')
    setNewTicker('')
    setError(null)
  }

  const save = async () => {
    setError(null)
    const q = parseNum(quantity)
    const p = parseNum(price)
    const a = parseNum(amount)
    const f = parseNum(fees) ?? 0
    const n = parseNum(net)
    const r = parseNum(pnl)
    if ([q, p, a, f, n, r].some((v) => Number.isNaN(v))) return setError('Hay algún número mal escrito.')
    if (!instrumentId) return setError('Elige el valor, fondo o cuenta.')
    if (instrumentId === NEW && !newName.trim()) return setError('Ponle nombre al valor nuevo.')
    if (a == null || a < 0) return setError(mode === 'valuation' ? 'Indica cuánto vale hoy.' : 'Indica el importe en euros.')
    if (!date) return setError('Falta la fecha.')

    setSaving(true)
    try {
      let id = instrumentId
      if (id === NEW) {
        id = await addInstrument(userId, {
          name: newName.trim(),
          isin: newIsin.trim().toUpperCase() || null,
          ticker: newTicker.trim().toUpperCase() || null,
          kind: newKind,
          currency: currency,
        })
      }
      if (mode === 'valuation') {
        await upsertValuation(userId, { instrumentId: id, broker, date, valueEur: a, quantity: q ?? position?.quantity ?? null, investedEur: position?.investedEur ?? null })
      } else {
        const input = {
          instrumentId: id,
          broker,
          date,
          type,
          quantity: q,
          price: p,
          priceCurrency: p != null ? currency : null,
          amountEur: a,
          feesEur: f,
          fxCostEur: 0,
          taxEur: 0,
          netEur: n,
          realizedPnlEur: r,
          note: note.trim() || null,
        }
        if (editOperation) await updateOperation(editOperation.id, { ...input, fxCostEur: editOperation.fxCostEur, taxEur: editOperation.taxEur })
        else await addOperation(userId, input)
      }
      reset()
      onClose()
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editOperation ? 'Editar movimiento' : editValuation ? 'Editar valor' : 'Apuntar'}>
      <div className="flex flex-col gap-4 pb-2">
        {!editing && <div className="flex gap-2">
          <ToggleChip active={mode === 'operation'} onClick={() => setMode('operation')}>Operación</ToggleChip>
          <ToggleChip active={mode === 'valuation'} onClick={() => setMode('valuation')}>Valor de hoy</ToggleChip>
        </div>}

        <div className="flex gap-2">
          {(['trade_republic', 'santander', 'other'] as Broker[]).map((b) => (
            <ToggleChip key={b} active={broker === b} onClick={() => setBroker(b)}>{BROKER_LABEL[b]}</ToggleChip>
          ))}
        </div>

        <Field label="Valor, fondo o cuenta">
          <select className={inputClass} value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)}>
            <option value="">Elige…</option>
            {instruments.map((i) => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
            <option value={NEW}>+ Uno nuevo</option>
          </select>
        </Field>

        {instrumentId === NEW && (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-white p-3">
            <div className="col-span-2">
              <Field label="Nombre">
                <input className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Vanguard FTSE All-World" />
              </Field>
            </div>
            <Field label="ISIN">
              <input className={inputClass} value={newIsin} onChange={(e) => setNewIsin(e.target.value)} placeholder="IE00B…" />
            </Field>
            <Field label="Ticker">
              <input className={inputClass} value={newTicker} onChange={(e) => setNewTicker(e.target.value)} placeholder="VWCE.DE" />
            </Field>
            <div className="col-span-2">
              <Field label="Tipo de inversión">
                <select className={inputClass} value={newKind} onChange={(e) => setNewKind(e.target.value as InstrumentKind)}>
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>{k.label}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        )}

        {mode === 'operation' && (
          <Field label="Qué ha pasado">
            <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as OperationType)}>
              {TYPES.map((t) => (
                <option key={t} value={t}>{OP_LABEL[t]}</option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Fecha">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>

        {(mode === 'valuation' || isTrade) && (
          <div className="grid grid-cols-3 gap-3">
            <Field label="Títulos">
              <input inputMode="decimal" className={inputClass} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder={position?.quantity ? String(position.quantity) : '—'} />
            </Field>
            {mode === 'operation' && (
              <>
                <Field label="Precio">
                  <input inputMode="decimal" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
                </Field>
                <Field label="Divisa">
                  <select className={inputClass} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option>EUR</option>
                    <option>USD</option>
                    <option>GBP</option>
                    <option>CHF</option>
                  </select>
                </Field>
              </>
            )}
          </div>
        )}

        <Field
          label={mode === 'valuation' ? (editValuation ? 'Lo que valía ese día (€)' : 'Lo que vale hoy (€)') : type === 'dividend' || type === 'interest' ? 'Bruto (€)' : 'Importe total (€)'}
          hint={
            mode === 'valuation'
              ? 'Queda como la foto de esta fecha para la evolución.'
              : isTrade
                ? 'Lo que pagas o recibes, con comisiones incluidas. En un reembolso o traspaso sin títulos, se entiende que sale todo.'
                : undefined
          }
        >
          <input inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>

        {mode === 'operation' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Comisiones (€)">
              <input inputMode="decimal" className={inputClass} value={fees} onChange={(e) => setFees(e.target.value)} placeholder="0" />
            </Field>
            {type === 'dividend' ? (
              <Field label="Neto en cuenta (€)">
                <input inputMode="decimal" className={inputClass} value={net} onChange={(e) => setNet(e.target.value)} />
              </Field>
            ) : type === 'sell' || type === 'redemption' ? (
              <Field label="Ganancia o pérdida (€)">
                <input inputMode="decimal" className={inputClass} value={pnl} onChange={(e) => setPnl(e.target.value)} placeholder="-736,10" />
              </Field>
            ) : (
              <div />
            )}
          </div>
        )}

        {mode === 'operation' && (
          <Field label="Nota">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" />
          </Field>
        )}

        {error && <p className="text-sm text-[#A3442F]">{error}</p>}
        <button type="button" className={primaryButton} disabled={saving} onClick={save}>
          {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar'}
        </button>
      </div>
    </Sheet>
  )
}
