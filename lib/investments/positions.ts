import type { Broker, InvestmentData, Operation, OperationType, Position, Valuation } from './types'

const ENTRY: OperationType[] = ['buy', 'subscription', 'transfer_in']
const EXIT: OperationType[] = ['sell', 'redemption', 'transfer_out']

const FLOW_IN: OperationType[] = ['buy', 'subscription', 'transfer_in', 'deposit']
const FLOW_OUT: OperationType[] = ['sell', 'redemption', 'transfer_out', 'withdrawal']

export const positionKey = (instrumentId: string, broker: Broker) => `${instrumentId}|${broker}`

type Ledger = {
  instrumentId: string
  broker: Broker
  quantity: number | null
  invested: number
  open: boolean
  closedOn: string | null
  dividends: number
  costs: number
}

/**
 * Recorre las operaciones en orden y calcula lo que queda en cada instrumento y bróker.
 * - Compras, suscripciones y traspasos de entrada suman (el importe incluye comisiones).
 * - Ventas, reembolsos y traspasos de salida restan a coste medio. Si no se indican títulos, la salida es total.
 * - Cuenta remunerada: ingresos suman, retiradas restan; los intereses no cambian lo invertido.
 */
export function buildLedgers(data: InvestmentData) {
  const instruments = new Map(data.instruments.map((i) => [i.id, i]))
  const ordered = [...data.operations].sort((a, b) => a.date.localeCompare(b.date))
  const ledgers = new Map<string, Ledger>()

  const get = (op: Operation) => {
    const key = positionKey(op.instrumentId, op.broker)
    let l = ledgers.get(key)
    if (!l) {
      l = { instrumentId: op.instrumentId, broker: op.broker, quantity: null, invested: 0, open: false, closedOn: null, dividends: 0, costs: 0 }
      ledgers.set(key, l)
    }
    return l
  }

  for (const op of ordered) {
    if (!instruments.has(op.instrumentId)) continue
    const l = get(op)
    if (ENTRY.includes(op.type) || op.type === 'deposit') {
      l.invested += op.amountEur
      if (op.quantity != null) l.quantity = (l.quantity ?? 0) + op.quantity
      l.open = true
      l.closedOn = null
      l.costs += op.feesEur + op.fxCostEur
    } else if (EXIT.includes(op.type)) {
      l.costs += op.feesEur + op.fxCostEur
      if (op.quantity != null && l.quantity && l.quantity > 0) {
        const share = Math.min(1, op.quantity / l.quantity)
        l.invested -= l.invested * share
        l.quantity -= op.quantity
        if (l.quantity <= 1e-6) {
          l.quantity = 0
          l.invested = 0
        }
      } else {
        l.invested = 0
        l.quantity = l.quantity != null ? 0 : null
      }
      if (l.invested <= 0.005) {
        l.open = false
        l.closedOn = op.date
      }
    } else if (op.type === 'withdrawal') {
      l.invested = Math.max(0, l.invested - op.amountEur)
    } else if (op.type === 'dividend') {
      l.dividends += op.amountEur
      l.costs += op.feesEur
    } else if (op.type === 'fee') {
      l.costs += op.amountEur
    } else if (op.type === 'interest') {
      l.open = true
    }
  }
  return ledgers
}

/**
 * Valor e invertido de una posición a cierre de un día: el último valor conocido más lo que se metió o se sacó
 * después. Sin esto, sacar dinero entre dos valoraciones parecería una pérdida (y meterlo, una ganancia).
 * `vals` y `ops` son los de esa posición, por orden de fecha.
 */
export function stateAt(data: InvestmentData, key: string, vals: Valuation[], ops: Operation[], date: string) {
  let last: Valuation | null = null
  for (const v of vals) {
    if (v.date <= date) last = v
    else break
  }
  const since = last?.date ?? ''
  const pending = ops.filter((o) => o.date > since && o.date <= date && (FLOW_IN.includes(o.type) || FLOW_OUT.includes(o.type)))
  if (pending.length === 0) return { value: last?.valueEur ?? 0, invested: last?.investedEur ?? 0, date: last?.date ?? null }
  const ledger = buildLedgers({ ...data, operations: ops.filter((o) => o.date <= date) }).get(key)
  if (!ledger?.open) return { value: 0, invested: 0, date: pending[pending.length - 1].date }
  const moved = pending.reduce((s, o) => s + (FLOW_IN.includes(o.type) ? o.amountEur : -o.amountEur), 0)
  return { value: Math.max(0, (last?.valueEur ?? 0) + moved), invested: ledger.invested, date: pending[pending.length - 1].date }
}

/** Agrupa por posición (instrumento y bróker), por orden de fecha. */
export function groupByPosition<T extends { instrumentId: string; broker: Broker; date: string }>(rows: T[]) {
  const byKey = new Map<string, T[]>()
  for (const r of rows) {
    const key = positionKey(r.instrumentId, r.broker)
    const list = byKey.get(key)
    if (list) list.push(r)
    else byKey.set(key, [r])
  }
  byKey.forEach((list) => list.sort((a, b) => a.date.localeCompare(b.date)))
  return byKey
}

export function buildPositions(data: InvestmentData): { open: Position[]; closed: Position[] } {
  const instruments = new Map(data.instruments.map((i) => [i.id, i]))
  const ledgers = buildLedgers(data)

  const valsByKey = groupByPosition(data.valuations)
  const opsByKey = groupByPosition(data.operations)

  const open: Position[] = []
  const closed: Position[] = []
  ledgers.forEach((l, key) => {
    const instrument = instruments.get(l.instrumentId)!
    const vals = valsByKey.get(key) ?? []
    const last = l.open && vals.length > 0 ? stateAt(data, key, vals, opsByKey.get(key) ?? [], '9999-12-31') : null
    const value = last ? round(last.value) : null
    const pos: Position = {
      key,
      instrument,
      broker: l.broker,
      quantity: l.quantity,
      investedEur: round(l.invested),
      valueEur: value,
      valueDate: last?.date ?? null,
      pnlEur: value != null && l.invested > 0 ? round(value - l.invested) : null,
      pnlPct: value != null && l.invested > 0 ? (value - l.invested) / l.invested : null,
      dividendsEur: round(l.dividends),
      costsEur: round(l.costs),
    }
    ;(l.open ? open : closed).push(pos)
  })
  open.sort((a, b) => (b.valueEur ?? b.investedEur) - (a.valueEur ?? a.investedEur))
  return { open, closed }
}

/**
 * Serie de la evolución: en cada fecha con alguna valoración, suma el último valor conocido
 * (con lo metido o sacado después) de cada posición que siguiera abierta ese día.
 */
export function buildEvolution(data: InvestmentData, broker: Broker | 'all' = 'all') {
  const ledgers = buildLedgers(data)
  const vals = data.valuations.filter((v) => broker === 'all' || v.broker === broker)
  const dates = Array.from(new Set(vals.map((v) => v.date))).sort()
  const byKey = groupByPosition(vals)
  const opsByKey = groupByPosition(data.operations)

  return dates.map((date) => {
    let value = 0
    let invested = 0
    byKey.forEach((list, k) => {
      const closedOn = ledgers.get(k)?.closedOn
      if (closedOn && closedOn <= date && !list.some((v) => v.date === date)) return
      const state = stateAt(data, k, list, opsByKey.get(k) ?? [], date)
      value += state.value
      invested += state.invested
    })
    return { date, value: round(value), invested: round(invested) }
  })
}

const round = (n: number) => Math.round(n * 100) / 100

/** Dinero neto que entra en la cartera entre dos fechas (from excluida, to incluida). */
export function netFlows(data: InvestmentData, from: string | null, to: string) {
  return data.operations.reduce((s, o) => {
    if ((from && o.date <= from) || o.date > to) return s
    if (FLOW_IN.includes(o.type)) return s + o.amountEur
    if (FLOW_OUT.includes(o.type)) return s - o.amountEur
    return s
  }, 0)
}

/** «Esta semana» compara con el valor de 7 días antes. */
export const weekBefore = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10)

export type PeriodResult = { key: string; label: string; from: string | null; gainEur: number | null; pct: number | null }

/**
 * Cuánto hemos ganado en cada periodo, descontando el dinero que metimos o sacamos:
 * ganancia = valor final − valor inicial − aportaciones netas del periodo.
 */
export function buildPeriods(data: InvestmentData, series: { date: string; value: number }[]): PeriodResult[] {
  if (series.length === 0) return []
  const last = series[series.length - 1]
  const before = (date: string) => [...series].reverse().find((p) => p.date <= date) ?? null
  const year = last.date.slice(0, 4)
  const month = last.date.slice(0, 7)
  const prevYearEnd = `${Number(year) - 1}-12-31`
  const [y, m] = month.split('-').map(Number)
  const prevMonthEnd = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10)

  const period = (key: string, label: string, start: { date: string; value: number } | null, allTime = false): PeriodResult => {
    if (allTime) {
      const inflows = data.operations.filter((o) => FLOW_IN.includes(o.type) && o.date <= last.date).reduce((s, o) => s + o.amountEur, 0)
      const gain = last.value - netFlows(data, null, last.date)
      return { key, label, from: null, gainEur: round(gain), pct: inflows > 0 ? gain / inflows : null }
    }
    if (!start) return { key, label, from: null, gainEur: null, pct: null }
    const flows = netFlows(data, start.date, last.date)
    const gain = last.value - start.value - flows
    const base = start.value + Math.max(0, flows)
    return { key, label, from: start.date, gainEur: round(gain), pct: base > 0 ? gain / base : null }
  }

  return [
    period('all', 'Desde que empezamos', null, true),
    period('year', `En ${year}`, before(prevYearEnd) ?? series[0]),
    period('month', 'Este mes', before(prevMonthEnd)),
    period('week', 'Esta semana', before(weekBefore(last.date))),
  ]
}

/** Serie de una sola posición. */
export function positionSeries(data: InvestmentData, key: string) {
  return data.valuations
    .filter((v) => positionKey(v.instrumentId, v.broker) === key)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((v) => ({ date: v.date, value: v.valueEur, invested: v.investedEur ?? 0 }))
}
