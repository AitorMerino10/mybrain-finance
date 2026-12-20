import type { Broker, InvestmentData, Operation, OperationType, Position } from './types'

const ENTRY: OperationType[] = ['buy', 'subscription', 'transfer_in']
const EXIT: OperationType[] = ['sell', 'redemption', 'transfer_out']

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

export function buildPositions(data: InvestmentData): { open: Position[]; closed: Position[] } {
  const instruments = new Map(data.instruments.map((i) => [i.id, i]))
  const ledgers = buildLedgers(data)

  const valsByKey = new Map<string, InvestmentData['valuations']>()
  for (const v of data.valuations) {
    const key = positionKey(v.instrumentId, v.broker)
    valsByKey.set(key, [...(valsByKey.get(key) ?? []), v])
  }

  const open: Position[] = []
  const closed: Position[] = []
  ledgers.forEach((l, key) => {
    const instrument = instruments.get(l.instrumentId)!
    const vals = (valsByKey.get(key) ?? []).sort((a, b) => a.date.localeCompare(b.date))
    const last = l.open ? vals[vals.length - 1] ?? null : null
    const prev = l.open && vals.length > 1 ? vals[vals.length - 2] : null
    const value = last?.valueEur ?? null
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
      weekChangeEur: last && prev ? round(last.valueEur - prev.valueEur) : null,
      weekChangePct: last && prev && prev.valueEur > 0 ? (last.valueEur - prev.valueEur) / prev.valueEur : null,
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
 * de cada posición que siguiera abierta ese día.
 */
export function buildEvolution(data: InvestmentData, broker: Broker | 'all' = 'all') {
  const ledgers = buildLedgers(data)
  const vals = data.valuations.filter((v) => broker === 'all' || v.broker === broker)
  const dates = Array.from(new Set(vals.map((v) => v.date))).sort()
  const byKey = new Map<string, InvestmentData['valuations']>()
  for (const v of vals) {
    const k = positionKey(v.instrumentId, v.broker)
    byKey.set(k, [...(byKey.get(k) ?? []), v])
  }
  byKey.forEach((list) => list.sort((a, b) => a.date.localeCompare(b.date)))

  return dates.map((date) => {
    let value = 0
    let invested = 0
    byKey.forEach((list, k) => {
      const closedOn = ledgers.get(k)?.closedOn
      if (closedOn && closedOn <= date && !list.some((v) => v.date === date)) return
      let last: (typeof list)[number] | null = null
      for (const v of list) {
        if (v.date <= date) last = v
        else break
      }
      if (!last) return
      value += last.valueEur
      invested += last.investedEur ?? 0
    })
    return { date, value: round(value), invested: round(invested) }
  })
}

const round = (n: number) => Math.round(n * 100) / 100

const FLOW_IN: OperationType[] = ['buy', 'subscription', 'transfer_in', 'deposit']
const FLOW_OUT: OperationType[] = ['sell', 'redemption', 'transfer_out', 'withdrawal']

/** Dinero neto que entra en la cartera entre dos fechas (from excluida, to incluida). */
export function netFlows(data: InvestmentData, from: string | null, to: string) {
  return data.operations.reduce((s, o) => {
    if ((from && o.date <= from) || o.date > to) return s
    if (FLOW_IN.includes(o.type)) return s + o.amountEur
    if (FLOW_OUT.includes(o.type)) return s - o.amountEur
    return s
  }, 0)
}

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
  const prev = series.length > 1 ? series[series.length - 2] : null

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
    period('week', 'Esta semana', prev),
  ]
}

/** Serie de una sola posición. */
export function positionSeries(data: InvestmentData, key: string) {
  return data.valuations
    .filter((v) => positionKey(v.instrumentId, v.broker) === key)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((v) => ({ date: v.date, value: v.valueEur, invested: v.investedEur ?? 0 }))
}
