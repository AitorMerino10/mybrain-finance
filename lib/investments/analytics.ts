import type { Instrument, InstrumentKind, InvestmentData, OperationType, Position } from './types'
import { buildLedgers, groupByPosition, netFlows, positionKey, stateAt, weekBefore } from './positions'

export type Scope = 'current' | 'all'
export type Filters = { group: string; scope: Scope; from: string; to: string }
/** Filtro «Solo bolsa»: acciones y fondos, sin empresas no cotizadas ni cuentas remuneradas. */
export const MARKET_GROUP = 'market'
export const isMarketKind = (base: InstrumentKind) => base !== 'unlisted' && base !== 'cash_account'
export const DEFAULT_FILTERS: Filters = { group: 'all', scope: 'current', from: '', to: '' }

/**
 * Deja solo lo que encaja con el tipo y con «cartera actual» (lo que seguimos teniendo hoy).
 * Las fechas se aplican después, sobre la serie y el histórico.
 */
export function filterData(data: InvestmentData, filters: Filters, openKeys: Set<string>): InvestmentData {
  // filters.group es el id del tipo de inversión del usuario, 'all' o MARKET_GROUP
  const inGroup = (i: Instrument) => filters.group === 'all' || (filters.group === MARKET_GROUP ? isMarketKind(i.kind) : i.kindId === filters.group)
  const keep = (instrumentId: string, broker: string) => {
    const inst = data.instruments.find((i) => i.id === instrumentId)
    if (!inst) return false
    if (!inGroup(inst)) return false
    if (filters.scope === 'current' && !openKeys.has(`${instrumentId}|${broker}`)) return false
    return true
  }
  const instruments = data.instruments.filter(inGroup)
  return {
    ...data,
    instruments,
    operations: data.operations.filter((o) => keep(o.instrumentId, o.broker)),
    valuations: data.valuations.filter((v) => keep(v.instrumentId, v.broker)),
  }
}

export const inDates = (date: string, from: string, to: string) => (!from || date >= from) && (!to || date <= to)

const FLOW_IN: OperationType[] = ['buy', 'subscription', 'transfer_in', 'deposit']
const FLOW_OUT: OperationType[] = ['sell', 'redemption', 'transfer_out', 'withdrawal']

/** Fechas de referencia a partir de la serie: 7 días antes, fin del mes pasado y fin del año pasado. */
export function referenceDates(dates: string[]) {
  if (dates.length === 0) return { last: null, week: null, month: null, year: null }
  const last = dates[dates.length - 1]
  const lastBefore = (d: string) => [...dates].reverse().find((x) => x <= d) ?? null
  const [y, m] = last.slice(0, 7).split('-').map(Number)
  const prevMonthEnd = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10)
  return {
    last,
    week: lastBefore(weekBefore(last)),
    month: lastBefore(prevMonthEnd),
    year: lastBefore(`${y - 1}-12-31`),
  }
}

type Change = { eur: number | null; pct: number | null }

export type PositionMetrics = {
  position: Position
  value: number
  invested: number
  origin: Change
  year: Change
  month: Change
  week: Change
}

/** Herramientas para leer el valor de una posición en una fecha. */
export function makeValueReader(data: InvestmentData) {
  const ledgers = buildLedgers(data)
  const byKey = groupByPosition(data.valuations)
  const opsByKey = groupByPosition(data.operations)
  const state = (key: string, date: string) => stateAt(data, key, byKey.get(key) ?? [], opsByKey.get(key) ?? [], date)

  const valueAt = (key: string, date: string) => {
    const list = byKey.get(key) ?? []
    const closedOn = ledgers.get(key)?.closedOn
    if (closedOn && closedOn <= date && !list.some((v) => v.date === date)) return 0
    return state(key, date).value
  }
  const investedAt = (key: string, date: string) => state(key, date).invested
  const flows = (key: string, from: string | null, to: string) =>
    data.operations.reduce((s, o) => {
      if (positionKey(o.instrumentId, o.broker) !== key) return s
      if ((from && o.date <= from) || o.date > to) return s
      if (FLOW_IN.includes(o.type)) return s + o.amountEur
      if (FLOW_OUT.includes(o.type)) return s - o.amountEur
      return s
    }, 0)
  return { valueAt, investedAt, flows, keys: Array.from(byKey.keys()) }
}

/** Ganancia y % de una posición entre dos fechas, descontando lo que metimos o sacamos entre medias. */
function change(reader: ReturnType<typeof makeValueReader>, key: string, from: string | null, to: string): Change {
  if (!from) return { eur: null, pct: null }
  const start = reader.valueAt(key, from)
  const end = reader.valueAt(key, to)
  const flows = reader.flows(key, from, to)
  const gain = end - start - flows
  const base = start + Math.max(0, flows)
  if (base <= 0) return { eur: null, pct: null }
  return { eur: round(gain), pct: gain / base }
}

export function buildMetrics(data: InvestmentData, positions: Position[], dates: string[]): PositionMetrics[] {
  const reader = makeValueReader(data)
  const ref = referenceDates(dates)
  return positions.map((p) => {
    const value = p.valueEur ?? p.investedEur
    const at = p.valueDate ?? ref.last ?? ''
    return {
      position: p,
      value,
      invested: p.investedEur,
      origin: { eur: p.pnlEur, pct: p.pnlPct },
      year: at ? change(reader, p.key, ref.year, at) : { eur: null, pct: null },
      month: at ? change(reader, p.key, ref.month, at) : { eur: null, pct: null },
      week: at ? change(reader, p.key, weekBefore(at), at) : { eur: null, pct: null },
    }
  })
}

/** Orden «peores primero»: origen, luego año, luego mes, luego semana. */
export function worstFirst(a: PositionMetrics, b: PositionMetrics) {
  for (const k of ['origin', 'year', 'month', 'week'] as const) {
    const x = a[k].pct ?? 0
    const y = b[k].pct ?? 0
    if (Math.abs(x - y) > 1e-9) return x - y
  }
  return 0
}

/** La serie en ganancia acumulada: lo que vale menos lo que hemos metido (neto) hasta ese día. Meter o sacar dinero no la mueve. */
export function toGain<P extends { date: string; value: number }>(points: P[], data: InvestmentData) {
  return points.map((p) => ({ ...p, value: round(p.value - netFlows(data, null, p.date)), invested: 0 }))
}

export type BreakdownRow = { key: string; name: string; value: number; prevValue: number; flows: number; market: number; invested: number }

/** Qué explica un punto de la gráfica: cambio frente al punto anterior y frente a lo metido. */
export function pointBreakdown(data: InvestmentData, dates: string[], date: string) {
  const reader = makeValueReader(data)
  const idx = dates.indexOf(date)
  const prev = idx > 0 ? dates[idx - 1] : null
  const names = new Map(data.instruments.map((i) => [i.id, i.name]))
  const rows: BreakdownRow[] = reader.keys
    .map((key) => {
      const value = reader.valueAt(key, date)
      const prevValue = prev ? reader.valueAt(key, prev) : 0
      const flows = reader.flows(key, prev, date)
      const invested = value > 0 ? reader.investedAt(key, date) : 0
      return { key, name: names.get(key.split('|')[0]) ?? '—', value, prevValue, flows, market: round(value - prevValue - flows), invested }
    })
    .filter((r) => r.value > 0 || r.prevValue > 0)
  const total = rows.reduce((s, r) => s + r.value, 0)
  const prevTotal = rows.reduce((s, r) => s + r.prevValue, 0)
  const flows = rows.reduce((s, r) => s + r.flows, 0)
  const invested = rows.reduce((s, r) => s + r.invested, 0)
  const ops = data.operations.filter((o) => (!prev || o.date > prev) && o.date <= date && [...FLOW_IN, ...FLOW_OUT].includes(o.type))
  return { date, prev, total, prevTotal, flows, market: round(total - prevTotal - flows), invested, rows, ops }
}

const round = (n: number) => Math.round(n * 100) / 100
