'use client'

import { useEffect, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { Instrument, InvestmentData, Operation, PrivateEvent } from '@/lib/investments/types'
import { addOperation, addPrivateEvent, deleteOperation, deletePrivateEvent, deleteValuation, saveOptionPurchase, updatePrivateEvent, upsertValuation, type PrivateEventInput } from '@/lib/investments/mutations'
import { holdingAt, nativePrice, vestedAt, type HoldingOp, type PrivateSummary } from '@/lib/investments/private'
import { parseNum } from './CaptureSheet'
import { Field, Sheet, fmtDate, fmtNum, inputClass, primaryButton } from './ui'

export type FormKind = 'grant' | 'exercise' | 'valuation' | 'buy' | 'sell'
export const FORM_LABEL: Record<FormKind, string> = {
  exercise: 'Comprar mis opciones',
  valuation: 'Nuevo precio de la acción',
  grant: 'Paquete de opciones',
  buy: 'Compra de acciones',
  sell: 'Venta de acciones',
}

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF']
const today = () => new Date().toISOString().slice(0, 10)
const str = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
const cents = (n: number) => Math.round(n * 100) / 100
const message = (e: unknown, fallback: string) => {
  const text = e instanceof Error ? e.message : ''
  if (text.includes('foreign key')) return 'Este paquete ya tiene compras. Borra antes esas compras.'
  return text || fallback
}

type FormProps = {
  company: Instrument
  data: InvestmentData
  summary: PrivateSummary
  userId: string
  onClose: () => void
}

type PricePoint = { date: string; price: number; currency: string; rate: number }

const pricePoints = (summary: PrivateSummary): PricePoint[] =>
  summary.valuations.flatMap((v) => {
    const price = nativePrice(v)
    const rate = v.currency === 'EUR' ? 1 : summary.rateOf(v.currency)
    return price != null && rate ? [{ date: v.date, price, currency: v.currency, rate }] : []
  })

/** Bróker donde están estas acciones: el de sus movimientos o, si no hay, el primero de la lista. */
const brokerFor = (data: InvestmentData, company: Instrument) => data.operations.find((o) => o.instrumentId === company.id)?.broker ?? data.brokers[0]?.id ?? ''

/**
 * Lo que valen las acciones entra en la cartera con el precio conocido en cada fecha. La tarea diaria sigue desde ahí.
 * Rehace también los días ya guardados desde `date` (o desde `before`, la fecha que tenía antes de editarlo), para que corregir una compra no deje valores viejos.
 */
async function storeValue({ userId, company, data, broker, ops, points, date, before }: { userId: string; company: Instrument; data: InvestmentData; broker: string; ops: HoldingOp[]; points: PricePoint[]; date: string; before?: string }) {
  if (points.length === 0) return
  const from = before && before < date ? before : date
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  const saved = data.valuations.filter((v) => v.instrumentId === company.id && v.broker === broker && v.date >= from)
  const days = Array.from(new Set([date, today(), ...saved.map((v) => v.date)]))
  await Promise.all(
    days.map(async (day) => {
      const holding = holdingAt(ops, day)
      if (!holding) return
      const old = saved.find((v) => v.date === day)
      if (holding.quantity <= 0) {
        if (old) await deleteValuation(company.id, broker, day)
        return
      }
      // Antes del primer precio apuntado se usa ese mismo
      const point = sorted.filter((p) => p.date <= day).pop() ?? sorted[0]
      const rate = old?.priceCurrency === point.currency && old.quantity && old.price && old.valueEur > 0 ? (old.quantity * old.price) / old.valueEur : point.rate
      await upsertValuation(userId, {
        instrumentId: company.id,
        broker,
        date: day,
        valueEur: cents((holding.quantity * point.price) / rate),
        quantity: holding.quantity,
        investedEur: holding.investedEur,
        price: { amount: point.price, currency: point.currency },
      })
    }),
  )
}

/** Paquetes, precios de la acción, y compras o ventas sueltas. */
export function PrivateForm({ kind, editing, company, data, summary, userId, onClose }: FormProps & { kind: Exclude<FormKind, 'exercise'> | null; editing: PrivateEvent | null }) {
  const section = useSectionRefresh()
  const [date, setDate] = useState(today())
  const [shares, setShares] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [price, setPrice] = useState('')
  const [rate, setRate] = useState('')
  const [companyValue, setCompanyValue] = useState('')
  const [round, setRound] = useState('')
  const [months, setMonths] = useState('')
  const [cliff, setCliff] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rateText = (cur: string) => {
    const known = cur === 'EUR' ? null : summary.rateOf(cur)
    return known ? str(Math.round(known * 10000) / 10000) : ''
  }

  useEffect(() => {
    if (!kind) return
    const lastGrant = summary.grants[summary.grants.length - 1]?.grant
    const cur = editing?.currency ?? summary.currency
    setError(null)
    setDate(editing?.date ?? today())
    setShares(str(editing?.shares))
    setCurrency(cur)
    setPrice(str(editing ? nativePrice(editing) : null))
    setRate(editing?.price && editing.priceEur ? str(Math.round((editing.price / editing.priceEur) * 10000) / 10000) : rateText(cur))
    setCompanyValue(str(editing?.companyValuationEur))
    setRound(editing?.round ?? '')
    // Un paquete nuevo suele llevar el mismo calendario que el anterior
    setMonths(str(editing ? editing.vestingMonths : lastGrant?.vestingMonths))
    setCliff(str(editing ? editing.cliffMonths : lastGrant?.cliffMonths))
    setNote(editing?.note ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, editing])

  const needsRate = currency !== 'EUR' && kind !== 'grant'

  const save = async () => {
    const broker = brokerFor(data, company)
    if (!broker) return setError('Crea primero un bróker en Configuración.')
    const n = parseNum(shares)
    const p = parseNum(price)
    const v = parseNum(companyValue)
    const r = needsRate ? parseNum(rate) : 1
    const m = parseNum(months)
    const c = parseNum(cliff)
    if ([n, p, v, r, m, c].some((x) => Number.isNaN(x))) return setError('Hay algún número mal escrito.')
    if (!date) return setError('Falta la fecha.')
    if (kind !== 'valuation' && (n == null || n <= 0)) return setError('Indica cuántas son.')
    if (p == null || p < 0) return setError('Indica el precio por acción.')
    if (r == null || r <= 0) return setError('Indica el cambio a euros.')
    if (kind === 'grant' && [m, c].some((x) => x != null && (!Number.isInteger(x) || x < 0))) return setError('Los meses tienen que ser números enteros.')
    if (kind === 'grant' && m != null && (m === 0 || (c ?? 0) > m)) return setError('El primer tramo no puede ser más largo que el calendario completo.')
    setSaving(true)
    setError(null)
    try {
      const points = pricePoints(summary)
      if (kind === 'buy' || kind === 'sell') {
        const amountEur = cents(((n ?? 0) * p) / r)
        await addOperation(userId, {
          instrumentId: company.id,
          broker,
          date,
          type: kind,
          quantity: n,
          price: p,
          priceCurrency: currency,
          amountEur,
          feesEur: 0,
          fxCostEur: 0,
          taxEur: 0,
          netEur: null,
          realizedPnlEur: null,
          note: note.trim() || null,
        })
        await storeValue({ userId, company, data, broker, ops: [...summary.ops, { date, type: kind, quantity: n, amountEur }], points, date })
      } else {
        const input: PrivateEventInput = {
          instrumentId: company.id,
          date,
          type: kind === 'grant' ? 'option_grant' : 'valuation',
          shares: kind === 'grant' ? n : null,
          currency,
          price: p,
          priceEur: currency === 'EUR' ? p : kind === 'valuation' ? Math.round((p / r) * 1e6) / 1e6 : null,
          companyValuationEur: kind === 'valuation' ? v : null,
          round: kind === 'valuation' ? round.trim() || null : null,
          vestingDate: editing?.vestingDate ?? null,
          vestingMonths: kind === 'grant' ? m : null,
          cliffMonths: kind === 'grant' ? c : null,
          note: note.trim() || null,
        }
        if (editing) await updatePrivateEvent(editing.id, input)
        else await addPrivateEvent(userId, input)
        if (kind === 'valuation') {
          const others = pricePoints({ ...summary, valuations: summary.valuations.filter((x) => x.id !== editing?.id) })
          await storeValue({ userId, company, data, broker, ops: summary.ops, points: [...others, { date, price: p, currency, rate: r }], date, before: editing?.date })
        }
      }
      // Primero los datos nuevos: el siguiente formulario se rellena con lo que queda por comprar
      await section.refresh()
      onClose()
    } catch (e) {
      setError(message(e, 'No se ha podido guardar.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!editing || !window.confirm('¿Borrar este registro?')) return
    try {
      await deletePrivateEvent(editing.id)
      // Primero los datos nuevos: el siguiente formulario se rellena con lo que queda por comprar
      await section.refresh()
      onClose()
    } catch (e) {
      setError(message(e, 'No se ha podido borrar.'))
    }
  }

  return (
    <Sheet open={kind != null} onClose={onClose} title={kind ? `${editing ? 'Editar · ' : ''}${FORM_LABEL[kind]}` : ''}>
      <div className="flex flex-col gap-4 pb-2">
        <Field label={kind === 'grant' ? 'Fecha en la que te las dan' : 'Fecha'}>
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {kind === 'valuation' && (
          <Field label="Ronda o motivo" hint="Por ejemplo: valor fiscal (409A), Serie E, compra a empleados…">
            <input className={inputClass} value={round} onChange={(e) => setRound(e.target.value)} />
          </Field>
        )}
        {kind !== 'valuation' && (
          <Field label={kind === 'grant' ? 'Nº de opciones' : 'Nº de acciones'}>
            <input inputMode="decimal" className={inputClass} value={shares} onChange={(e) => setShares(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={kind === 'grant' ? 'Precio al que puedes comprar' : 'Precio por acción'}>
            <input inputMode="decimal" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Divisa">
            <select
              className={inputClass}
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value)
                setRate(rateText(e.target.value))
              }}
            >
              {Array.from(new Set([...CURRENCIES, currency])).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
        {needsRate && (
          <Field label={`Cambio: cuántos ${currency} es 1 €`} hint="Viene puesto el último que conocemos">
            <input inputMode="decimal" className={inputClass} value={rate} onChange={(e) => setRate(e.target.value)} />
          </Field>
        )}
        {kind === 'valuation' && (
          <Field label="Valoración de la empresa (€)" hint="Opcional, para tenerlo registrado">
            <input inputMode="decimal" className={inputClass} value={companyValue} onChange={(e) => setCompanyValue(e.target.value)} />
          </Field>
        )}
        {kind === 'grant' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Meses hasta tenerlas todas" hint="4 años son 48">
              <input inputMode="numeric" className={inputClass} value={months} onChange={(e) => setMonths(e.target.value)} />
            </Field>
            <Field label="Meses del primer tramo" hint="Antes no se desbloquea nada">
              <input inputMode="numeric" className={inputClass} value={cliff} onChange={(e) => setCliff(e.target.value)} />
            </Field>
          </div>
        )}
        <Field label="Nota">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" />
        </Field>
        <FormFooter error={error} saving={saving} onSave={save} onRemove={editing ? remove : undefined} />
      </div>
    </Sheet>
  )
}

/** Compra de opciones ya desbloqueadas: cuántas de cada paquete, lo pagado y los impuestos. */
export function PurchaseForm({ open, editing, company, data, summary, userId, onClose }: FormProps & { open: boolean; editing: Operation | null }) {
  const section = useSectionRefresh()
  const [date, setDate] = useState(today())
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [paid, setPaid] = useState('')
  const [benefit, setBenefit] = useState('')
  const [tax, setTax] = useState('')
  const [taxNote, setTaxNote] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const linesOf = (op: Operation | null) => summary.purchases.find((p) => p.op.id === op?.id)?.lines ?? []

  useEffect(() => {
    if (!open) return
    const lines = linesOf(editing)
    setError(null)
    setDate(editing?.date ?? today())
    // Compra nueva: todo lo que ya está desbloqueado y sin comprar
    setCounts(
      Object.fromEntries(
        summary.grants.map((g) => {
          const n = editing ? lines.filter((l) => l.grant?.id === g.grant.id).reduce((s, l) => s + (l.event.shares ?? 0), 0) : g.available
          return [g.grant.id, n > 0 ? str(n) : '']
        }),
      ),
    )
    setPaid(str(editing?.amountEur))
    setBenefit(str(editing?.benefitInKindEur))
    setTax(str(editing?.benefitTaxEur))
    setTaxNote(editing?.taxNote ?? '')
    setNote(editing?.note ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing])

  const parsed = summary.grants.map((g) => ({ g, n: parseNum(counts[g.grant.id] ?? '') }))
  const currency = summary.grants[0]?.grant.currency ?? 'EUR'
  const totalNative = parsed.reduce((s, { g, n }) => s + (n && !Number.isNaN(n) ? n * (g.strike ?? 0) : 0), 0)
  const knownRate = summary.rateOf(currency)
  const estimate = knownRate ? cents(totalNative / knownRate) : null

  const save = async () => {
    const broker = editing?.broker ?? brokerFor(data, company)
    if (!broker) return setError('Crea primero un bróker en Configuración.')
    const amount = parseNum(paid)
    const b = parseNum(benefit)
    const t = parseNum(tax)
    if ([amount, b, t, ...parsed.map((x) => x.n)].some((x) => Number.isNaN(x))) return setError('Hay algún número mal escrito.')
    if (!date) return setError('Falta la fecha.')
    const chosen = parsed.filter((x) => (x.n ?? 0) > 0)
    if (chosen.length === 0) return setError('Indica cuántas opciones has comprado.')
    if (chosen.some((x) => x.g.grant.currency !== currency || x.g.strike == null)) return setError('Apunta por separado los paquetes con otra divisa o sin precio.')
    const mine = linesOf(editing)
    for (const { g, n } of chosen) {
      const before = mine.filter((l) => l.grant?.id === g.grant.id).reduce((s, l) => s + (l.event.shares ?? 0), 0)
      const free = Math.max(0, vestedAt(g.grant, date) - (g.bought - before))
      if (n! > free) return setError(`Del paquete del ${fmtDate(g.grant.date)} solo podías comprar ${fmtNum(free)} en esa fecha.`)
    }
    if (amount == null || amount < 0) return setError('Indica cuánto has pagado en euros.')
    setSaving(true)
    setError(null)
    try {
      await saveOptionPurchase(
        userId,
        {
          instrumentId: company.id,
          broker,
          date,
          currency,
          lines: chosen.map(({ g, n }) => ({ grantId: g.grant.id, shares: n!, price: g.strike! })),
          paidEur: amount,
          benefitInKindEur: b,
          benefitTaxEur: t,
          taxNote: taxNote.trim() || null,
          note: note.trim() || null,
          isDateApprox: editing != null && editing.isDateApprox && editing.date === date,
        },
        editing?.id ?? null,
      )
      const quantity = chosen.reduce((s, x) => s + x.n!, 0)
      await storeValue({
        userId,
        company,
        data,
        broker,
        ops: [...summary.ops.filter((o) => o.id !== editing?.id), { date, type: 'buy', quantity, amountEur: amount }],
        points: pricePoints(summary),
        date,
        before: editing?.date,
      })
      // Primero los datos nuevos: el siguiente formulario se rellena con lo que queda por comprar
      await section.refresh()
      onClose()
    } catch (e) {
      setError(message(e, 'No se ha podido guardar.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!editing || !window.confirm('¿Borrar esta compra?')) return
    try {
      await deleteOperation(editing.id)
      await storeValue({ userId, company, data, broker: editing.broker, ops: summary.ops.filter((o) => o.id !== editing.id), points: pricePoints(summary), date: editing.date })
      // Primero los datos nuevos: el siguiente formulario se rellena con lo que queda por comprar
      await section.refresh()
      onClose()
    } catch (e) {
      setError(message(e, 'No se ha podido borrar.'))
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Editar la compra' : FORM_LABEL.exercise}>
      <div className="flex flex-col gap-4 pb-2">
        {summary.grants.length === 0 && <p className="text-[13px] text-[#5E636E]">Apunta primero el paquete de opciones que te han dado.</p>}
        <Field label="Fecha de la compra">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {summary.grants.map((g) => (
          <Field key={g.grant.id} label={`Paquete del ${fmtDate(g.grant.date)}, a ${str(g.strike)} ${g.grant.currency}`} hint={`Desbloqueadas hoy y sin comprar: ${fmtNum(g.available)}`}>
            <input inputMode="numeric" className={inputClass} value={counts[g.grant.id] ?? ''} onChange={(e) => setCounts((c) => ({ ...c, [g.grant.id]: e.target.value }))} placeholder="0" />
          </Field>
        ))}
        <Field
          label="Pagado en total (€)"
          hint={totalNative > 0 ? `Son ${fmtNum(cents(totalNative))} ${currency}${currency !== 'EUR' && estimate ? `, unos ${fmtNum(estimate)} € al último cambio` : ''}` : undefined}
        >
          <input inputMode="decimal" className={inputClass} value={paid} onChange={(e) => setPaid(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ganancia en especie (€)" hint="La que te comunica la empresa">
            <input inputMode="decimal" className={inputClass} value={benefit} onChange={(e) => setBenefit(e.target.value)} />
          </Field>
          <Field label="Impuestos pagados (€)" hint="Vacío si aún no lo sabes">
            <input inputMode="decimal" className={inputClass} value={tax} onChange={(e) => setTax(e.target.value)} />
          </Field>
        </div>
        <Field label="Nota sobre los impuestos">
          <textarea className={`${inputClass} h-auto min-h-[5rem] py-2.5`} value={taxNote} onChange={(e) => setTaxNote(e.target.value)} placeholder="Opcional" />
        </Field>
        <Field label="Nota">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" />
        </Field>
        <FormFooter error={error} saving={saving} onSave={save} onRemove={editing ? remove : undefined} />
      </div>
    </Sheet>
  )
}

function FormFooter({ error, saving, onSave, onRemove }: { error: string | null; saving: boolean; onSave: () => void; onRemove?: () => void }) {
  return (
    <>
      {error && <p role="alert" className="text-sm text-[#A3442F]">{error}</p>}
      <button type="button" className={primaryButton} disabled={saving} onClick={onSave}>
        {saving ? 'Guardando…' : 'Guardar'}
      </button>
      {onRemove && (
        <button type="button" onClick={onRemove} className="self-center text-[12.5px] text-[#A3442F] underline">
          Borrar
        </button>
      )}
    </>
  )
}
