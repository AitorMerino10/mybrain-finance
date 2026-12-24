'use client'

import { Fragment, useMemo, useState } from 'react'
import { Area, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { BrokerDef, Instrument, InvestmentData, KindDef, Position } from '@/lib/investments/types'
import { buildEvolution, netFlows, positionKey, positionSeries } from '@/lib/investments/positions'
import { buildMetrics, inDates, pointBreakdown, toGain, worstFirst, type PositionMetrics } from '@/lib/investments/analytics'
import { useHidden } from '@/lib/investments/hidden'
import { toIndex } from '@/lib/investments/mask'
import { CashIncomeDetail } from './CashIncomeDetail'
import { BrokerBadge, brokerOf, C, Card, CardTitle, DISPLAY, Empty, OP_LABEL, Pill, ToggleChip, fmtDate, fmtEur, fmtNum, fmtPct, fmtShare, fmtSigned, toneOf } from './ui'

const RANGES = [
  { key: '1m', label: '1 mes', days: 31 },
  { key: '3m', label: '3 meses', days: 92 },
  { key: 'ytd', label: 'Este año', days: null },
  { key: 'all', label: 'Todo', days: null },
] as const
type RangeKey = (typeof RANGES)[number]['key']

type Point = { date: string; value: number; invested: number }

function cut(points: Point[], range: RangeKey) {
  if (points.length === 0) return points
  const last = points[points.length - 1].date
  if (range === 'all') return points
  if (range === 'ytd') {
    const startYear = `${last.slice(0, 4)}-01-01`
    const idx = points.findIndex((p) => p.date >= startYear)
    return points.slice(Math.max(0, idx - 1))
  }
  const days = RANGES.find((r) => r.key === range)!.days!
  const from = new Date(new Date(`${last}T12:00:00Z`).getTime() - days * 86400000).toISOString().slice(0, 10)
  const idx = points.findIndex((p) => p.date >= from)
  return points.slice(Math.max(0, idx - 1))
}

const PERIODS = [
  { key: 'origin', label: 'Desde la compra', short: 'Desde compra' },
  { key: 'year', label: 'Este año', short: 'Este año' },
  { key: 'month', label: 'Este mes', short: 'Este mes' },
  { key: 'week', label: 'Esta semana', short: 'Esta semana' },
] as const
type PeriodKey = (typeof PERIODS)[number]['key']

const SORTS = [
  { key: 'worst', label: 'Peores primero' },
  { key: 'best', label: 'Mejores primero' },
  { key: 'value', label: 'Más valor' },
] as const
type SortKey = (typeof SORTS)[number]['key']

export function SummaryTab({
  data,
  open,
  closed,
  showClosed,
  from,
  to,
  onEditValue,
  onEditInstrument,
  onShowSignals,
}: {
  data: InvestmentData
  open: Position[]
  closed: Position[]
  showClosed: boolean
  from: string
  to: string
  onEditValue?: (p: Position) => void
  onEditInstrument?: (i: Instrument) => void
  onShowSignals: (instrumentId: string) => void
}) {
  const hidden = useHidden()
  const [range, setRange] = useState<RangeKey>('all')
  // Por defecto, la ganancia: el valor total salta cuando se mete o se saca dinero
  const [view, setView] = useState<'gain' | 'value'>('gain')
  const [selected, setSelected] = useState<string | null>(null)
  const [sort, setSort] = useState<SortKey>('worst')
  // Quita los puntos iniciales a cero (antes de la primera compra).
  const evolution = useMemo(() => {
    const e = buildEvolution(data)
    const first = e.findIndex((p) => p.value > 0)
    return first > 0 ? e.slice(first) : e
  }, [data])
  const dates = useMemo(() => evolution.map((p) => p.date), [evolution])
  const custom = Boolean(from || to)
  const shown = useMemo(() => (custom ? evolution.filter((p) => inDates(p.date, from, to)) : cut(evolution, range)), [custom, evolution, from, to, range])
  const rangeGain = shown.length > 1 ? shown[shown.length - 1].value - shown[0].value - netFlows(data, shown[0].date, shown[shown.length - 1].date) : null
  const total = open.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  const gainView = !hidden && view === 'gain'
  const points = useMemo(
    () => (hidden ? toIndex(shown, (a, b) => netFlows(data, a, b)) : gainView ? toGain(shown, data) : shown),
    [hidden, gainView, shown, data],
  )
  const rangePct = hidden && points.length > 1 ? points[points.length - 1].value / 100 - 1 : null

  const metrics = useMemo(() => buildMetrics(data, open, dates), [data, open, dates])
  const sorted = useMemo(() => {
    const list = [...metrics]
    if (sort === 'worst') list.sort(worstFirst)
    else if (sort === 'best') list.sort((a, b) => worstFirst(b, a))
    else list.sort((a, b) => b.value - a.value)
    return list
  }, [metrics, sort])

  const breakdown = useMemo(() => (selected && dates.includes(selected) ? pointBreakdown(data, dates, selected) : null), [selected, data, dates])

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card id="evolucion" className="lg:col-span-2">
        <CardTitle
          right={
            rangeGain != null ? (
              <span className="text-[13px] font-semibold" style={{ fontFamily: DISPLAY, color: toneOf(rangeGain) }}>
                Ganancia en el periodo: {hidden ? fmtPct(rangePct) : fmtSigned(rangeGain)}
              </span>
            ) : null
          }
        >
          {hidden ? 'Evolución (índice, base 100)' : gainView ? 'Evolución de la ganancia' : 'Evolución del valor'}
        </CardTitle>
        {custom ? (
          <p className="mb-3 text-[12.5px] text-[#5E636E]">
            {from ? `Desde el ${fmtDate(from)}` : 'Desde el principio'} {to ? `hasta el ${fmtDate(to)}` : 'hasta hoy'}
          </p>
        ) : (
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {RANGES.map((r) => (
              <ToggleChip key={r.key} active={range === r.key} onClick={() => setRange(r.key)}>
                {r.label}
              </ToggleChip>
            ))}
          </div>
        )}
        {!hidden && (
          <div className="mb-3 flex gap-2">
            <ToggleChip active={view === 'gain'} onClick={() => setView('gain')}>Ganancia</ToggleChip>
            <ToggleChip active={view === 'value'} onClick={() => setView('value')}>Valor total</ToggleChip>
          </div>
        )}
        {shown.length < 2 ? (
          <Empty>No hay suficientes fotos en estas fechas para dibujar la línea.</Empty>
        ) : (
          <EvolutionChart points={points} gain={gainView} height="h-64" selected={selected} onPointClick={(d) => setSelected((cur) => (cur === d ? null : d))} />
        )}
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#5E636E]">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-[#121418]" /> {hidden ? 'Rentabilidad' : gainView ? 'Lo ganado desde el principio' : 'Lo que vale'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-[#5E636E]" /> {hidden ? '100 = el primer día de la gráfica' : gainView ? 'Ni ganar ni perder' : 'Lo que hemos metido'}
          </span>
          {gainView && <span>Meter o sacar dinero no mueve esta línea.</span>}
          <span>Toca un punto para ver qué cambió desde el punto anterior.</span>
        </p>
        {breakdown && <Breakdown b={breakdown} onClose={() => setSelected(null)} />}
      </Card>
      <KindSplit open={open} kinds={data.kinds} />
      </div>

      {metrics.length > 0 && <Movers metrics={metrics} />}

      <Card id="posiciones">
        <CardTitle right={<span className="text-xs text-[#5E636E]">{open.length} posiciones</span>}>Lo que tenemos hoy</CardTitle>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {SORTS.map((s) => (
            <ToggleChip key={s.key} active={sort === s.key} onClick={() => setSort(s.key)}>
              {s.label}
            </ToggleChip>
          ))}
        </div>
        {open.length === 0 ? (
          <Empty>No hay posiciones abiertas con estos filtros.</Empty>
        ) : (
          <PositionsTable rows={sorted} total={total} data={data} onEditValue={onEditValue} onEditInstrument={onEditInstrument} onShowSignals={onShowSignals} />
        )}
        <p className="mt-3 text-[11.5px] text-[#5E636E]">
          Cómo leer los %: «Desde compra» compara con lo que pagaste. «Este año», con el valor a 31 de diciembre (o con la compra, si es de este año). «Este mes», con el cierre del mes pasado. «Esta semana», con el valor de 7 días antes. Los precios se actualizan cada noche; los fondos van uno o dos días por detrás. Si metiste o sacaste dinero entre medias, no cuenta como ganancia.
        </p>
      </Card>

      {showClosed && closed.length > 0 && (
        <Card id="cerradas">
          <CardTitle>Lo que ya vendimos</CardTitle>
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {closed.map((p) => {
              const ops = data.operations.filter((o) => o.instrumentId === p.instrument.id && o.broker === p.broker)
              const realized = ops.reduce((s, o) => s + (o.realizedPnlEur ?? 0), 0)
              const bought = ops.filter((o) => ['buy', 'subscription', 'transfer_in'].includes(o.type)).reduce((s, o) => s + o.amountEur, 0)
              const lastExit = ops.filter((o) => ['sell', 'redemption', 'transfer_out'].includes(o.type)).map((o) => o.date).sort().pop()
              return (
                <li key={p.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium">{p.instrument.name}</p>
                    <p className="text-[11.5px] text-[#5E636E]">
                      {lastExit ? `Vendida el ${fmtDate(lastExit)}` : 'Cerrada'}
                      {!hidden && ` · comprada por ${fmtEur(bought)}`}
                    </p>
                  </div>
                  <div className="text-right text-sm" style={{ fontFamily: DISPLAY }}>
                    <span style={{ color: toneOf(realized) }}>{hidden ? fmtPct(bought > 0 ? realized / bought : null) : fmtSigned(realized)}</span>
                    {!hidden && <p className="text-[11px] text-[#5E636E]">{bought > 0 ? fmtPct(realized / bought) : 'resultado'}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}

/** Celda de % coloreada: verde si sube, teja suave si baja. La intensidad crece con el tamaño del cambio. */
function PctCell({ pct, eur }: { pct: number | null; eur?: number | null }) {
  if (pct == null) return <span className="text-[12px] text-[#A6AAB2]">—</span>
  const strength = Math.min(1, Math.abs(pct) / 0.15)
  const bg = pct >= 0 ? `rgba(31,157,107,${0.08 + strength * 0.22})` : `rgba(196,85,63,${0.07 + strength * 0.2})`
  const color = pct >= 0 ? '#14684A' : '#8F3B28'
  return (
    <span className="inline-flex min-w-[64px] flex-col items-end rounded-lg px-2 py-1 leading-tight" style={{ background: bg, color }} title={eur != null ? fmtSigned(eur) : undefined}>
      <span className="text-[12.5px] font-semibold">{fmtPct(pct)}</span>
      {eur != null && <span className="text-[10.5px] opacity-80">{fmtSigned(eur)}</span>}
    </span>
  )
}

function PositionsTable({
  rows,
  total,
  data,
  onEditValue,
  onEditInstrument,
  onShowSignals,
}: {
  rows: PositionMetrics[]
  total: number
  data: InvestmentData
  onEditValue?: (p: Position) => void
  onEditInstrument?: (i: Instrument) => void
  onShowSignals: (instrumentId: string) => void
}) {
  const hidden = useHidden()
  const [expanded, setExpanded] = useState<string | null>(null)
  return (
    <div className="-mx-4 overflow-x-auto sm:-mx-5">
      <table className={`w-full ${hidden ? 'min-w-[540px]' : 'min-w-[720px]'} border-collapse text-left`}>
        <thead>
          <tr className="text-[11px] uppercase tracking-[0.06em] text-[#5E636E]">
            <th className="sticky left-0 z-10 bg-white shadow-[6px_0_8px_-6px_rgba(18,20,24,0.18)] px-4 py-2 font-medium sm:px-5">Inversión · % de la cartera</th>
            {!hidden && (
              <>
                <th className="px-2 py-2 text-right font-medium">Valor actual</th>
                <th className="px-2 py-2 text-right font-medium">Valor de compra</th>
              </>
            )}
            {PERIODS.map((p) => (
              <th key={p.key} className="px-2 py-2 text-right font-medium last:pr-4 sm:last:pr-5">
                {p.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const p = m.position
            const isOpen = expanded === p.key
            const weight = total > 0 ? m.value / total : 0
            return (
              <Fragment key={p.key}>
                <tr
                  className="cursor-pointer border-t border-[rgba(18,20,24,0.08)] hover:bg-[#FAFAF8]"
                  onClick={() => setExpanded(isOpen ? null : p.key)}
                  aria-expanded={isOpen}
                >
                  <td className="sticky left-0 z-10 bg-white shadow-[6px_0_8px_-6px_rgba(18,20,24,0.18)] max-w-[150px] px-4 py-2.5 sm:max-w-[220px] sm:px-5">
                    <p className="truncate text-[14px] font-semibold">{p.instrument.name}</p>
                    <p className="text-[11.5px] text-[#5E636E]">
                      {p.instrument.kindName} · {fmtPct(weight).replace('+', '')}
                    </p>
                  </td>
                  {!hidden && (
                    <>
                      <td className="px-2 py-2.5 text-right text-[14px] font-semibold" style={{ fontFamily: DISPLAY }}>
                        {fmtEur(m.value)}
                      </td>
                      <td className="px-2 py-2.5 text-right text-[13px] text-[#3A3F48]" style={{ fontFamily: DISPLAY }}>
                        {fmtEur(m.invested)}
                      </td>
                    </>
                  )}
                  {PERIODS.map((per) => (
                    <td key={per.key} className="px-2 py-2.5 text-right last:pr-4 sm:last:pr-5">
                      <PctCell pct={m[per.key].pct} eur={hidden ? null : m[per.key].eur} />
                    </td>
                  ))}
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={hidden ? 5 : 7} className="px-4 pb-3 sm:px-5">
                      <PositionDetail p={p} data={data} onEditValue={onEditValue} onEditInstrument={onEditInstrument} onShowSignals={onShowSignals} />
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function PositionDetail({
  p,
  data,
  onEditValue,
  onEditInstrument,
  onShowSignals,
}: {
  p: Position
  data: InvestmentData
  onEditValue?: (p: Position) => void
  onEditInstrument?: (i: Instrument) => void
  onShowSignals: (instrumentId: string) => void
}) {
  const hidden = useHidden()
  // En la cuenta remunerada lo que interesa es el interés acumulado, no el saldo
  const isCash = p.instrument.kind === 'cash_account'
  const series = useMemo(() => {
    const points = positionSeries(data, p.key)
    const own = { ...data, operations: data.operations.filter((o) => positionKey(o.instrumentId, o.broker) === p.key) }
    if (!hidden) return isCash ? toGain(points, own) : points
    if (points.length === 0) return points
    return toIndex(points, (a, b) => netFlows(own, a, b))
  }, [data, p.key, hidden, isCash])
  const nSignals = data.signals.filter((s) => s.instrumentId === p.instrument.id).length
  return (
    // En el móvil la tabla es más ancha que la pantalla: el detalle se queda fijo y del ancho visible
    <div className="sticky left-4 w-[calc(100vw-66px)] rounded-xl bg-[#F7F7F5] p-3 sm:left-5 sm:w-[calc(100vw-90px)] md:static md:w-auto">
      {isCash && !hidden && series.length >= 2 && <p className="mb-1 text-[12px] text-[#5E636E]">Intereses acumulados</p>}
      {series.length >= 2 ? <EvolutionChart points={series} gain={isCash && !hidden} height="h-40" /> : <p className="text-[12.5px] text-[#5E636E]">Aún no hay suficientes fotos de esta posición.</p>}
      {isCash && <CashIncomeDetail data={data} position={p} />}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#3A3F48]">
        <BrokerBadge broker={brokerOf(data.brokers, p.broker)} />
        {!hidden && p.quantity != null && p.quantity > 0 && <span>{fmtNum(p.quantity)} títulos</span>}
        {p.valueDate && <span>Valor a {fmtDate(p.valueDate)}</span>}
        {p.dividendsEur > 0 && <span>Dividendos {hidden ? `${fmtShare(p.investedEur > 0 ? p.dividendsEur / p.investedEur : null, 2)} de lo invertido` : fmtEur(p.dividendsEur)}</span>}
        {p.costsEur > 0 && <span>Comisiones {hidden ? `${fmtShare(p.investedEur > 0 ? p.costsEur / p.investedEur : null, 2)} de lo invertido` : fmtEur(p.costsEur)}</span>}
        {p.instrument.terPct != null && p.instrument.terPct > 0 && <span>Coste anual {String(p.instrument.terPct).replace('.', ',')} %</span>}
        {p.instrument.isin && <span>{p.instrument.isin}</span>}
      </div>
      {p.instrument.plan && <p className="mt-1.5 text-[12px] text-[#3A3F48]">Plan: {p.instrument.plan}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {onEditValue && (
          <button type="button" onClick={() => onEditValue(p)} className="h-9 rounded-full bg-[#121418] px-4 text-[12.5px] font-semibold text-white">
            Editar valor
          </button>
        )}
        {onEditInstrument && (
          <button type="button" onClick={() => onEditInstrument(p.instrument)} className="h-9 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-4 text-[12.5px]">
            Editar datos y tipo
          </button>
        )}
        <button type="button" onClick={() => onShowSignals(p.instrument.id)} className="h-9 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-4 text-[12.5px]">
          Ver señales ({nSignals})
        </button>
      </div>
    </div>
  )
}

/** Vista rápida: cuántas van mejor o peor en cada periodo y cuáles son las peores. */
function Movers({ metrics }: { metrics: PositionMetrics[] }) {
  return (
    <Card id="semaforo">
      <CardTitle>Quién sube y quién baja</CardTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PERIODS.map((per) => {
          const withData = metrics.filter((m) => m[per.key].pct != null)
          const worse = withData.filter((m) => (m[per.key].pct ?? 0) < -0.0005).sort((a, b) => (a[per.key].pct ?? 0) - (b[per.key].pct ?? 0))
          const better = withData.filter((m) => (m[per.key].pct ?? 0) > 0.0005).sort((a, b) => (b[per.key].pct ?? 0) - (a[per.key].pct ?? 0))
          const n = withData.length || 1
          return (
            <div key={per.key} className="rounded-xl bg-[#F7F7F5] p-3">
              <p className="text-[12px] font-semibold text-[#3A3F48]">{per.label}</p>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[rgba(18,20,24,0.06)]">
                <div style={{ width: `${(worse.length / n) * 100}%`, background: C.down }} />
                <div style={{ width: `${((n - worse.length - better.length) / n) * 100}%` }} />
                <div style={{ width: `${(better.length / n) * 100}%`, background: C.up }} />
              </div>
              <p className="mt-1.5 text-[11.5px] text-[#5E636E]">
                <span style={{ color: C.down }}>{worse.length} bajan</span> · <span style={{ color: C.up }}>{better.length} suben</span>
              </p>
              <ul className="mt-2 flex flex-col gap-1">
                {worse.slice(0, 3).map((m) => (
                  <MoverLine key={m.position.key} name={m.position.instrument.name} pct={m[per.key].pct} />
                ))}
                {worse.length === 0 &&
                  better.slice(0, 2).map((m) => <MoverLine key={m.position.key} name={m.position.instrument.name} pct={m[per.key].pct} />)}
              </ul>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function MoverLine({ name, pct }: { name: string; pct: number | null }) {
  return (
    <li className="flex items-center justify-between gap-2 text-[12px]">
      <span className="truncate text-[#3A3F48]">{name}</span>
      <span className="shrink-0 font-semibold" style={{ color: toneOf(pct) }}>
        {fmtPct(pct)}
      </span>
    </li>
  )
}

function Breakdown({ b, onClose }: { b: ReturnType<typeof pointBreakdown>; onClose: () => void }) {
  const hidden = useHidden()
  const rows = [...b.rows].sort((x, y) => Math.abs(y.market) - Math.abs(x.market))
  const marketPct = (r: { market: number; flows: number }, prev: number) => {
    const base = prev + Math.max(0, r.flows)
    return base > 0 ? r.market / base : null
  }
  const vsInvested = b.total - b.invested
  return (
    <div className="mt-4 rounded-xl bg-[#F7F7F5] p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold" style={{ fontFamily: DISPLAY }}>
            {fmtDate(b.date)}
            {!hidden && ` · ${fmtEur(b.total)}`}
          </p>
          <p className="text-[12px] text-[#5E636E]">{b.prev ? `Lo que cambió desde el punto anterior y lo que ganamos en total hasta ese día` : 'Primer punto de la serie'}</p>
        </div>
        <button type="button" onClick={onClose} className="text-[12px] text-[#5E636E] underline">
          Cerrar
        </button>
      </div>
      {hidden ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <MiniStat label={b.prev ? `Subida o bajada desde el ${fmtDate(b.prev, { day: 'numeric', month: 'short' })}` : 'Subida o bajada'} value={fmtPct(marketPct(b, b.prevTotal))} color={toneOf(b.market)} />
          <MiniStat label="Ganancia acumulada (vs. todo lo metido)" value={fmtPct(b.invested > 0 ? vsInvested / b.invested : null)} color={toneOf(vsInvested)} />
        </div>
      ) : (
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MiniStat label={b.prev ? `Cambio desde el ${fmtDate(b.prev, { day: 'numeric', month: 'short' })}` : 'Cambio'} value={fmtSigned(b.total - b.prevTotal)} />
        <MiniStat label={b.flows < 0 ? 'De eso, dinero que sacaste' : 'De eso, dinero nuevo metido'} value={fmtSigned(b.flows)} />
        <MiniStat label="De eso, por subidas o bajadas" value={fmtSigned(b.market)} color={toneOf(b.market)} />
        <MiniStat label="Ganancia acumulada (vs. todo lo metido)" value={fmtSigned(vsInvested)} color={toneOf(vsInvested)} sub={b.invested > 0 ? fmtPct(vsInvested / b.invested) : undefined} />
      </div>
      )}
      {b.ops.length > 0 && (
        <div className="mt-3">
          <p className="text-[11px] uppercase tracking-[0.06em] text-[#5E636E]">Compras y ventas desde el punto anterior</p>
          <ul className="mt-1 flex flex-col gap-0.5 text-[12.5px] text-[#3A3F48]">
            {b.ops.map((o) => (
              <li key={o.id}>
                {fmtDate(o.date, { day: 'numeric', month: 'short' })} · {OP_LABEL[o.type]} · {b.rows.find((r) => r.key.startsWith(o.instrumentId))?.name ?? ''}
                {!hidden && ` · ${fmtEur(o.amountEur)}`}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[480px] text-[12.5px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.06em] text-[#5E636E]">
              <th className="py-1 text-left font-medium">Inversión</th>
              <th className="py-1 text-right font-medium">{hidden ? 'Peso' : 'Valor'}</th>
              <th className="py-1 text-right font-medium">Cambio</th>
              <th className="py-1 text-right font-medium">Ganancia acumulada</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const vsInv = r.invested > 0 ? r.value - r.invested : null
              return (
                <tr key={r.key} className="border-t border-[rgba(18,20,24,0.06)]">
                  <td className="max-w-[200px] truncate py-1.5 pr-2">{r.name}</td>
                  <td className="py-1.5 text-right" style={{ fontFamily: DISPLAY }}>{hidden ? fmtShare(b.total > 0 ? r.value / b.total : null) : fmtEur(r.value)}</td>
                  <td className="py-1.5 text-right" style={{ color: toneOf(r.market) }}>
                    {hidden ? fmtPct(marketPct(r, r.prevValue)) : fmtSigned(r.market)}
                    {!hidden && r.flows !== 0 && <span className="text-[#5E636E]"> (además {r.flows > 0 ? 'metiste' : 'sacaste'} {fmtEur(Math.abs(r.flows))})</span>}
                  </td>
                  <td className="py-1.5 text-right" style={{ color: toneOf(vsInv) }}>
                    {vsInv == null ? '—' : hidden ? fmtPct(vsInv / r.invested) : `${fmtSigned(vsInv)} · ${fmtPct(vsInv / r.invested)}`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function MiniStat({ label, value, color, sub }: { label: string; value: string; color?: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-white p-2.5">
      <p className="text-[11px] text-[#5E636E]">{label}</p>
      <p className="text-[15px] font-semibold" style={{ fontFamily: DISPLAY, color }}>{value}</p>
      {sub && <p className="text-[11px]" style={{ color }}>{sub}</p>}
    </div>
  )
}

export function EvolutionChart({
  points,
  gain = false,
  height = 'h-56',
  selected = null,
  onPointClick,
}: {
  points: Point[]
  /** Los puntos son ganancia acumulada, no valor */
  gain?: boolean
  height?: string
  selected?: string | null
  onPointClick?: (date: string) => void
}) {
  const hidden = useHidden()
  const min = Math.min(...points.map((p) => Math.min(p.value, gain ? 0 : p.invested || p.value)))
  const max = Math.max(...points.map((p) => Math.max(p.value, p.invested)))
  const pad = (max - min) * 0.12 || max * 0.02
  const id = useMemo(() => `invFill${Math.random().toString(36).slice(2, 8)}`, [])
  const multiYear = points[0].date.slice(0, 4) !== points[points.length - 1].date.slice(0, 4)
  // Eje de tiempo real: el histórico es semanal y lo nuevo, diario
  const timed = points.map((p) => ({ ...p, t: Date.parse(`${p.date}T12:00:00Z`) }))
  const dayOf = (t: unknown) => new Date(Number(t)).toISOString().slice(0, 10)
  return (
    <div className={`${height} w-full ${onPointClick ? 'cursor-pointer' : ''}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={timed}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          onClick={onPointClick ? (state) => state?.activeLabel != null && onPointClick(dayOf(state.activeLabel)) : undefined}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.mint} stopOpacity={0.7} />
              <stop offset="100%" stopColor={C.mint} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(18,20,24,0.06)" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(t) => fmtDate(dayOf(t), multiYear ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })}
            tick={{ fontSize: 11, fill: C.muted }}
            axisLine={false}
            tickLine={false}
            minTickGap={44}
          />
          <YAxis
            domain={[Math.floor(min - pad), Math.ceil(max + pad)]}
            tickFormatter={(v) => (max >= 10000 ? `${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: gain ? 1 : 0 })}k` : `${Math.round(v)}`)}
            tick={{ fontSize: 11, fill: C.muted }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip
            formatter={(v, name) =>
              hidden
                ? name === 'value'
                  ? [`${Number(v).toLocaleString('es-ES', { maximumFractionDigits: 1 })} (${fmtPct(Number(v) / 100 - 1)})`, 'Índice']
                  : ['100', 'Inicio']
                : [fmtEur(Number(v)), name === 'value' ? (gain ? 'Ganancia' : 'Valor') : 'Metido']
            }
            labelFormatter={(d) => fmtDate(dayOf(d))}
            contentStyle={{ borderRadius: 12, border: '1px solid rgba(18,20,24,0.1)', fontSize: 12 }}
          />
          {selected && <ReferenceLine x={Date.parse(`${selected}T12:00:00Z`)} stroke={C.ink} strokeDasharray="2 3" />}
          <Area type="monotone" dataKey="value" stroke={C.ink} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 5 }} />
          {gain ? (
            <ReferenceLine y={0} stroke={C.muted} strokeDasharray="4 4" strokeWidth={1.5} />
          ) : (
            <Line type="stepAfter" dataKey="invested" stroke={C.muted} strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Reparto por bróker (va en el histórico, no en la principal). */
export function BrokerSplit({ open, brokers }: { open: Position[]; brokers: BrokerDef[] }) {
  const hidden = useHidden()
  const byBroker = brokers
    .map((b) => {
      const list = open.filter((p) => p.broker === b.id)
      return { broker: b, value: list.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0), count: list.length }
    })
    .filter((b) => b.count > 0)
  const total = byBroker.reduce((s, b) => s + b.value, 0)
  if (byBroker.length === 0) return null
  return (
    <Card id="por-broker">
      <CardTitle>Dónde está el dinero</CardTitle>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full">
        {byBroker.map((b) => (
          <div key={b.broker.id} style={{ width: `${(b.value / total) * 100}%`, background: b.broker.color }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {byBroker.map((b) => (
          <li key={b.broker.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <BrokerBadge broker={b.broker} />
              <Pill>{b.count} posiciones</Pill>
            </span>
            <span style={{ fontFamily: DISPLAY }}>
              {!hidden && `${fmtEur(b.value)} · `}
              <span className={hidden ? '' : 'text-[#5E636E]'}>{fmtShare(b.value / total)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Reparto del dinero por tipo de inversión. */
function KindSplit({ open, kinds }: { open: Position[]; kinds: KindDef[] }) {
  const hidden = useHidden()
  const slices = kinds
    .map((k) => ({
      key: k.id,
      label: k.name,
      color: k.color,
      value: open.filter((p) => p.instrument.kindId === k.id).reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0),
    }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value)
  const total = slices.reduce((s, x) => s + x.value, 0)
  return (
    <Card id="reparto">
      <CardTitle>Reparto por tipo</CardTitle>
      {total <= 0 ? (
        <Empty>No hay nada que repartir con estos filtros.</Empty>
      ) : (
        <>
          <div className="relative mx-auto h-48 w-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={slices} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="100%" paddingAngle={1.5} stroke="none" isAnimationActive={false}>
                  {slices.map((s) => (
                    <Cell key={s.key} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, name) => [`${hidden ? '' : `${fmtEur(Number(v))} · `}${fmtShare(Number(v) / total)}`, String(name)]}
                  contentStyle={{ borderRadius: 12, border: '1px solid rgba(18,20,24,0.1)', fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] text-[#5E636E]">{hidden ? 'Tipos' : 'Total'}</span>
              <span className="text-[16px] font-semibold" style={{ fontFamily: DISPLAY }}>{hidden ? slices.length : fmtEur(total)}</span>
            </div>
          </div>
          <ul className="mt-4 flex flex-col gap-2">
            {slices.map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="shrink-0" style={{ fontFamily: DISPLAY }}>
                    {!hidden && `${fmtEur(s.value)} · `}
                    <span className={hidden ? '' : 'text-[#5E636E]'}>{fmtShare(s.value / total)}</span>
                  </span>
                </li>
              ))}
          </ul>
        </>
      )}
    </Card>
  )
}
