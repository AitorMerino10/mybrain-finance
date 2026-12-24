'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { Instrument, InvestmentData, Operation, PrivateEvent } from '@/lib/investments/types'
import { addOperation, addPrivateEvent, deletePrivateEvent, updatePrivateEvent, upsertValuation, type PrivateEventInput } from '@/lib/investments/mutations'
import { useHidden } from '@/lib/investments/hidden'
import { parseNum } from './CaptureSheet'
import { C, Card, CardTitle, DISPLAY, Empty, Field, Pill, Sheet, ToggleChip, fmtDate, fmtEur, fmtNum, fmtPct, fmtSigned, inputClass, primaryButton, toneOf } from './ui'

type FormKind = 'grant' | 'exercise' | 'buy' | 'sell' | 'valuation'
const FORM_LABEL: Record<FormKind, string> = {
  grant: 'Opciones recibidas',
  exercise: 'Ejercer opciones',
  buy: 'Compra de acciones',
  sell: 'Venta de acciones',
  valuation: 'Nueva valoración',
}

const fmtPrice = (n: number | null | undefined) =>
  n == null ? '—' : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 4 }).format(n)
const fmtBig = (n: number | null | undefined) =>
  n == null ? '—' : n >= 1e9 ? `${(n / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 2 })} mil M€` : n >= 1e6 ? `${(n / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 1 })} M€` : fmtEur(n)

/** Cuentas de una empresa no cotizada: acciones, opciones y lo que ganaríamos vendiendo al último precio. */
export function privateSummary(data: InvestmentData, instrumentId: string) {
  const events = data.privateEvents.filter((e) => e.instrumentId === instrumentId)
  const ops = data.operations.filter((o) => o.instrumentId === instrumentId).sort((a, b) => a.date.localeCompare(b.date))
  const valuations = events.filter((e) => e.type === 'valuation').sort((a, b) => a.date.localeCompare(b.date))
  const last = valuations[valuations.length - 1] ?? null
  const price = last?.priceEur ?? null

  const buys = ops.filter((o) => ['buy', 'subscription', 'transfer_in'].includes(o.type))
  const sells = ops.filter((o) => ['sell', 'redemption', 'transfer_out'].includes(o.type))
  const bought = buys.reduce((s, o) => s + (o.quantity ?? 0), 0)
  const sold = sells.reduce((s, o) => s + (o.quantity ?? 0), 0)
  const held = Math.max(0, bought - sold)
  const cost = buys.reduce((s, o) => s + o.amountEur, 0)
  const avgCost = bought > 0 ? cost / bought : null
  const heldCost = avgCost != null ? held * avgCost : cost
  const missingQty = buys.some((o) => o.quantity == null)
  const sharesValue = price != null && held > 0 ? held * price : null

  const grants = events.filter((e) => e.type === 'option_grant')
  const granted = grants.reduce((s, e) => s + (e.shares ?? 0), 0)
  const exercised = events.filter((e) => e.type === 'option_exercise').reduce((s, e) => s + (e.shares ?? 0), 0)
  const optionsLeft = Math.max(0, granted - exercised)
  const strikeAvg = granted > 0 ? grants.reduce((s, e) => s + (e.shares ?? 0) * (e.priceEur ?? 0), 0) / granted : null
  const optionsGain = price != null && strikeAvg != null && optionsLeft > 0 ? optionsLeft * Math.max(0, price - strikeAvg) : null

  return { events, ops, buys, sells, valuations, last, price, held, cost: heldCost, avgCost, missingQty, sharesValue, grants, granted, exercised, optionsLeft, strikeAvg, optionsGain }
}

export function PrivateTab({ data, userId, readOnly = false, onEditOperation }: { data: InvestmentData; userId: string; readOnly?: boolean; onEditOperation: (op: Operation) => void }) {
  const hidden = useHidden()
  const companies = data.instruments.filter((i) => i.kind === 'unlisted' && !i.isWatchlist)
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [form, setForm] = useState<FormKind | null>(null)
  const [editing, setEditing] = useState<PrivateEvent | null>(null)
  const company = companies.find((c) => c.id === companyId) ?? companies[0]
  const s = useMemo(() => (company ? privateSummary(data, company.id) : null), [data, company])

  if (!company || !s) return <Empty>No hay empresas no cotizadas.{!readOnly && ' Crea una desde «Apuntar» con el tipo «Empresa no cotizada».'}</Empty>

  const sharesGain = s.sharesValue != null ? s.sharesValue - s.cost : null
  const totalGain = (sharesGain ?? 0) + (s.optionsGain ?? 0)
  const sharesPct = sharesGain != null && s.cost > 0 ? sharesGain / s.cost : null
  const strikePct = s.price != null && s.strikeAvg ? s.price / s.strikeAvg - 1 : null
  const firstPrice = s.valuations.find((v) => v.priceEur)?.priceEur ?? null
  const pricePct = s.price != null && firstPrice && s.valuations.length > 1 ? s.price / firstPrice - 1 : null

  return (
    <div className="flex flex-col gap-4">
      {companies.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {companies.map((c) => (
            <ToggleChip key={c.id} active={c.id === company.id} onClick={() => setCompanyId(c.id)}>
              {c.name}
            </ToggleChip>
          ))}
        </div>
      )}

      <Card>
        <CardTitle right={s.last ? <span className="text-xs text-[#5E636E]">Precio de {s.last.round ?? 'la última valoración'} · {fmtDate(s.last.date)}</span> : null}>
          {company.name}
        </CardTitle>
        {hidden ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Stat label="Acciones: ganancia sobre lo que costaron" value={fmtPct(sharesPct)} color={toneOf(sharesPct)} />
            <Stat label="Opciones: precio actual sobre el de ejercicio" value={fmtPct(strikePct)} color={toneOf(strikePct)} />
            <Stat label="Precio desde la primera valoración" value={fmtPct(pricePct)} color={toneOf(pricePct)} />
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Último precio por acción" value={fmtPrice(s.price)} sub={s.last?.companyValuationEur ? `Empresa: ${fmtBig(s.last.companyValuationEur)}` : undefined} />
          <Stat label="Acciones compradas" value={s.held > 0 ? fmtNum(s.held) : '—'} sub={`Coste ${fmtEur(s.cost)}${s.avgCost ? ` · ${fmtPrice(s.avgCost)}/acción` : ''}`} />
          <Stat label="Opciones pendientes" value={s.optionsLeft > 0 ? fmtNum(s.optionsLeft) : '—'} sub={s.strikeAvg != null ? `Precio de ejercicio ${fmtPrice(s.strikeAvg)}` : undefined} />
          <Stat
            label="Ganaría si vendiese hoy"
            value={s.price == null ? '—' : fmtSigned(totalGain)}
            color={s.price == null ? undefined : toneOf(totalGain)}
            sub={s.price == null ? 'Falta una valoración' : `Acciones ${fmtSigned(sharesGain)} · opciones ${fmtSigned(s.optionsGain ?? 0)}`}
          />
        </div>
        )}
        {s.missingQty && (
          <p className="mt-3 rounded-xl bg-[rgba(230,160,30,0.12)] p-3 text-[12.5px] text-[#6B4700]">
            A alguna compra le falta el nº de acciones, así que no se puede calcular lo que vale.{!readOnly && ' Edítala abajo para completarlo.'}
          </p>
        )}
        {!readOnly && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(FORM_LABEL) as FormKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setEditing(null)
                  setForm(k)
                }}
                className="h-9 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-3.5 text-[12.5px] hover:bg-[#F7F7F5]"
              >
                + {FORM_LABEL[k]}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Acciones</CardTitle>
        {s.buys.length + s.sells.length === 0 ? (
          <Empty>Aún no hay compras.</Empty>
        ) : (
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {[...s.buys, ...s.sells]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((o) => {
                const isBuy = s.buys.includes(o)
                const unit = o.price ?? (o.quantity ? o.amountEur / o.quantity : null)
                const gain = isBuy && s.price != null && o.quantity ? o.quantity * s.price - o.amountEur : null
                return (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Pill tone={isBuy ? 'mint' : 'ink'}>{isBuy ? 'Compra' : 'Venta'}</Pill>
                        <span className="text-[12px] text-[#5E636E]">{fmtDate(o.date)}</span>
                      </div>
                      {!hidden && (
                        <p className="mt-1 text-[13px] text-[#3A3F48]">
                          {o.quantity != null ? `${fmtNum(o.quantity)} acciones a ${fmtPrice(unit)}` : 'Nº de acciones sin apuntar'} · {fmtEur(o.amountEur, true)}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {gain != null && (
                        <span className="text-right text-[13px]" style={{ fontFamily: DISPLAY, color: toneOf(gain) }}>
                          {!hidden && fmtSigned(gain)}
                          <span className="block text-[11px]">{fmtPct(o.amountEur > 0 ? gain / o.amountEur : null)}</span>
                        </span>
                      )}
                      {!readOnly && <EditButton onClick={() => onEditOperation(o)} />}
                    </div>
                  </li>
                )
              })}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Opciones</CardTitle>
        {s.grants.length === 0 ? (
          <Empty>No hay opciones apuntadas.</Empty>
        ) : (
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {s.events
              .filter((e) => e.type !== 'valuation')
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((e) => {
                const gain = e.type === 'option_grant' && s.price != null && e.shares && e.priceEur != null ? e.shares * Math.max(0, s.price - e.priceEur) : null
                return (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Pill tone={e.type === 'option_grant' ? 'mint' : 'neutral'}>{e.type === 'option_grant' ? 'Me dan opciones' : 'Ejercidas'}</Pill>
                        <span className="text-[12px] text-[#5E636E]">{fmtDate(e.date)}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-[#3A3F48]">
                        {hidden ? 'Opciones' : `${fmtNum(e.shares)} opciones${e.priceEur != null ? ` a ${fmtPrice(e.priceEur)}` : ''}`}
                        {e.vestingDate ? ` · consolidan el ${fmtDate(e.vestingDate)}` : ''}
                      </p>
                      {e.note && <p className="text-[12px] text-[#5E636E]">{e.note}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {gain != null && (
                        <span className="text-[13px]" style={{ fontFamily: DISPLAY, color: toneOf(gain) }}>
                          {hidden ? fmtPct(e.priceEur && s.price != null ? Math.max(0, s.price / e.priceEur - 1) : null) : fmtSigned(gain)}
                        </span>
                      )}
                      {!readOnly && <EditButton onClick={() => { setEditing(e); setForm(e.type === 'option_grant' ? 'grant' : 'exercise') }} />}
                    </div>
                  </li>
                )
              })}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Valoraciones de la empresa</CardTitle>
        {s.valuations.length === 0 ? (
          <Empty>Apunta la última valoración o ronda para saber cuánto vale lo que tienes.</Empty>
        ) : (
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {[...s.valuations].reverse().map((v, i, arr) => {
              const older = arr[i + 1]
              const change = older?.priceEur && v.priceEur ? v.priceEur / older.priceEur - 1 : null
              return (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium">
                      {v.round ?? 'Valoración'} <span className="text-[12px] font-normal text-[#5E636E]">· {fmtDate(v.date)}</span>
                    </p>
                    {!hidden && (
                      <p className="text-[12.5px] text-[#3A3F48]">
                        {fmtPrice(v.priceEur)} por acción{v.companyValuationEur ? ` · empresa ${fmtBig(v.companyValuationEur)}` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {change != null && (
                      <span className="text-[13px] font-semibold" style={{ color: toneOf(change) }}>
                        {fmtPct(change)}
                      </span>
                    )}
                    {!readOnly && <EditButton onClick={() => { setEditing(v); setForm('valuation') }} />}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {!readOnly && (
        <PrivateForm
          kind={form}
          editing={editing}
          company={company}
          data={data}
          userId={userId}
          onClose={() => {
            setForm(null)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="text-[12px] text-[#5E636E] underline" onClick={onClick}>
      Editar
    </button>
  )
}

function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-xl bg-[#F7F7F5] p-3">
      <p className="text-[11px] text-[#5E636E]">{label}</p>
      <p className="mt-0.5 text-[18px] font-semibold" style={{ fontFamily: DISPLAY, color: color ?? C.ink }}>{value}</p>
      {sub && <p className="text-[11.5px] text-[#5E636E]">{sub}</p>}
    </div>
  )
}

const today = () => new Date().toISOString().slice(0, 10)
const str = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

function PrivateForm({
  kind,
  editing,
  company,
  data,
  userId,
  onClose,
}: {
  kind: FormKind | null
  editing: PrivateEvent | null
  company: Instrument
  data: InvestmentData
  userId: string
  onClose: () => void
}) {
  const section = useSectionRefresh()
  const [date, setDate] = useState(today())
  const [shares, setShares] = useState('')
  const [price, setPrice] = useState('')
  const [companyValue, setCompanyValue] = useState('')
  const [round, setRound] = useState('')
  const [vesting, setVesting] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!kind) return
    setError(null)
    setDate(editing?.date ?? today())
    setShares(str(editing?.shares))
    setPrice(str(editing?.priceEur))
    setCompanyValue(str(editing?.companyValuationEur))
    setRound(editing?.round ?? '')
    setVesting(editing?.vestingDate ?? '')
    setNote(editing?.note ?? '')
  }, [kind, editing])

  // Bróker donde están estas acciones: el de sus movimientos o, si no hay, el primero de la lista.
  const brokerId = data.operations.find((o) => o.instrumentId === company.id)?.broker ?? data.brokers[0]?.id ?? ''

  const save = async () => {
    if (!brokerId) return setError('Crea primero un bróker en Configuración.')
    const n = parseNum(shares)
    const p = parseNum(price)
    const v = parseNum(companyValue)
    if ([n, p, v].some((x) => Number.isNaN(x))) return setError('Hay algún número mal escrito.')
    if (!date) return setError('Falta la fecha.')
    if (kind !== 'valuation' && (n == null || n <= 0)) return setError('Indica el número de acciones u opciones.')
    if ((kind === 'valuation' || kind === 'buy' || kind === 'sell' || kind === 'grant') && p == null) return setError('Indica el precio por acción.')
    setSaving(true)
    setError(null)
    try {
      if (kind === 'buy' || kind === 'sell') {
        await addOperation(userId, {
          instrumentId: company.id,
          broker: brokerId,
          date,
          type: kind,
          quantity: n,
          price: p,
          priceCurrency: 'EUR',
          amountEur: Math.round((n ?? 0) * (p ?? 0) * 100) / 100,
          feesEur: 0,
          fxCostEur: 0,
          taxEur: 0,
          netEur: null,
          realizedPnlEur: null,
          note: note.trim() || null,
        })
      } else {
        const type = kind === 'grant' ? 'option_grant' : kind === 'exercise' ? 'option_exercise' : 'valuation'
        const input: PrivateEventInput = {
          instrumentId: company.id,
          date,
          type,
          shares: n,
          priceEur: p,
          companyValuationEur: kind === 'valuation' ? v : null,
          round: kind === 'valuation' ? round.trim() || null : null,
          vestingDate: kind === 'grant' ? vesting || null : null,
          note: note.trim() || null,
        }
        if (editing) await updatePrivateEvent(editing.id, input)
        else await addPrivateEvent(userId, input)
        // Al ejercer, las opciones se convierten en acciones compradas al precio de ejercicio.
        if (kind === 'exercise' && !editing && p != null) {
          await addOperation(userId, {
            instrumentId: company.id,
            broker: brokerId,
            date,
            type: 'buy',
            quantity: n,
            price: p,
            priceCurrency: 'EUR',
            amountEur: Math.round((n ?? 0) * p * 100) / 100,
            feesEur: 0,
            fxCostEur: 0,
            taxEur: 0,
            netEur: null,
            realizedPnlEur: null,
            note: 'Ejercicio de opciones',
          })
        }
      }
      // Lo que valen las acciones entra en la cartera con el último precio conocido.
      const s = privateSummary(data, company.id)
      const lastPrice = kind === 'valuation' ? p : s.price
      const held = kind === 'buy' ? s.held + (n ?? 0) : kind === 'sell' ? s.held - (n ?? 0) : s.held
      if (lastPrice != null && held > 0 && !s.missingQty) {
        await upsertValuation(userId, {
          instrumentId: company.id,
          broker: brokerId,
          date,
          valueEur: Math.round(held * lastPrice * 100) / 100,
          quantity: held,
          investedEur: Math.round((kind === 'buy' ? s.cost + (n ?? 0) * (p ?? 0) : s.cost) * 100) / 100,
        })
      }
      onClose()
      section.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!editing || !window.confirm('¿Borrar este registro?')) return
    try {
      await deletePrivateEvent(editing.id)
      onClose()
      section.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido borrar.')
    }
  }

  const sharesLabel = kind === 'grant' || kind === 'exercise' ? 'Nº de opciones' : 'Nº de acciones'
  const priceLabel = kind === 'grant' || kind === 'exercise' ? 'Precio de ejercicio (€)' : 'Precio por acción (€)'

  return (
    <Sheet open={kind != null} onClose={onClose} title={kind ? `${editing ? 'Editar · ' : ''}${FORM_LABEL[kind]}` : ''}>
      <div className="flex flex-col gap-4 pb-2">
        <Field label="Fecha">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {kind === 'valuation' && (
          <Field label="Ronda o motivo" hint="Por ejemplo: Serie E, valoración anual, compra a empleados…">
            <input className={inputClass} value={round} onChange={(e) => setRound(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          {kind !== 'valuation' && (
            <Field label={sharesLabel}>
              <input inputMode="decimal" className={inputClass} value={shares} onChange={(e) => setShares(e.target.value)} />
            </Field>
          )}
          <Field label={priceLabel}>
            <input inputMode="decimal" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          {kind === 'valuation' && (
            <Field label="Valoración de la empresa (€)" hint="Opcional, para tenerlo registrado">
              <input inputMode="decimal" className={inputClass} value={companyValue} onChange={(e) => setCompanyValue(e.target.value)} placeholder="2000000000" />
            </Field>
          )}
        </div>
        {kind === 'grant' && (
          <Field label="Fecha en la que consolidan" hint="Opcional">
            <input type="date" className={inputClass} value={vesting} onChange={(e) => setVesting(e.target.value)} />
          </Field>
        )}
        {kind === 'exercise' && !editing && <p className="text-[12px] text-[#5E636E]">Se apuntará también como compra de acciones a ese precio.</p>}
        <Field label="Nota">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" />
        </Field>
        {error && <p className="text-sm text-[#A3442F]">{error}</p>}
        <button type="button" className={primaryButton} disabled={saving} onClick={save}>
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
        {editing && (
          <button type="button" onClick={remove} className="self-center text-[12.5px] text-[#A3442F] underline">
            Borrar
          </button>
        )}
      </div>
    </Sheet>
  )
}
