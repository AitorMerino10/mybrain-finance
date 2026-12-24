import type { InvestmentData, Operation, PrivateEvent } from './types'

/** Empresas no cotizadas: calendario de las opciones, compras y lo que vale todo al último precio. */

const BUY = ['buy', 'subscription', 'transfer_in']
const SELL = ['sell', 'redemption', 'transfer_out']
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d

export const isBuy = (o: Pick<Operation, 'type'>) => BUY.includes(o.type)
export const isSell = (o: Pick<Operation, 'type'>) => SELL.includes(o.type)

export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10)
}

type Schedule = Pick<PrivateEvent, 'date' | 'shares' | 'vestingMonths' | 'cliffMonths' | 'vestingDate'>

/** Opciones desbloqueadas a los `months` meses: nada hasta el primer tramo y luego la parte proporcional cada mes. */
const vestedAfter = (g: Schedule, months: number) => {
  const total = g.shares ?? 0
  if (!g.vestingMonths || months >= g.vestingMonths) return total
  if (months < (g.cliffMonths ?? 0)) return 0
  // El margen evita que un redondeo del ordenador quite una opción
  return Math.floor((total * months) / g.vestingMonths + 1e-9)
}

export function vestedAt(g: Schedule, date: string) {
  if (!g.vestingMonths) return date >= (g.vestingDate ?? g.date) ? g.shares ?? 0 : 0
  if (date < g.date) return 0
  let months = 0
  while (months < g.vestingMonths && addMonths(g.date, months + 1) <= date) months++
  return vestedAfter(g, months)
}

/** Próximo desbloqueo después de `date`, o null si ya están todas. */
export function nextVesting(g: Schedule, date: string): { date: string; shares: number } | null {
  const now = vestedAt(g, date)
  if (!g.vestingMonths) return g.vestingDate && g.vestingDate > date && g.shares ? { date: g.vestingDate, shares: g.shares } : null
  for (let m = 1; m <= g.vestingMonths; m++) {
    const day = addMonths(g.date, m)
    if (day > date && vestedAfter(g, m) > now) return { date: day, shares: vestedAfter(g, m) - now }
  }
  return null
}

/** Precio de un evento en su divisa. */
export const nativePrice = (e: PrivateEvent) => e.price ?? (e.currency === 'EUR' ? e.priceEur : null)

export type GrantStatus = {
  grant: PrivateEvent
  total: number
  strike: number | null
  strikeEur: number | null
  bought: number
  vested: number
  /** Desbloqueadas que aún no se han comprado */
  available: number
  locked: number
  next: { date: string; shares: number } | null
  end: string | null
  availableGain: number | null
  lockedGain: number | null
  pct: number | null
}

export type Purchase = {
  op: Operation
  lines: { event: PrivateEvent; grant: PrivateEvent | null; costEur: number; valueEur: number | null }[]
  valueEur: number | null
  gainEur: number | null
}

export type PrivateSummary = ReturnType<typeof privateSummary>

export function privateSummary(data: InvestmentData, instrumentId: string, today = new Date().toISOString().slice(0, 10)) {
  const events = data.privateEvents.filter((e) => e.instrumentId === instrumentId)
  const ops = data.operations.filter((o) => o.instrumentId === instrumentId).sort((a, b) => a.date.localeCompare(b.date))
  const valuations = events.filter((e) => e.type === 'valuation').sort((a, b) => a.date.localeCompare(b.date))
  const last = valuations[valuations.length - 1] ?? null
  const lastPrice = last ? nativePrice(last) : null
  const currency = last?.currency ?? events[events.length - 1]?.currency ?? data.instruments.find((i) => i.id === instrumentId)?.currency ?? 'EUR'

  // Cuántas unidades de cada divisa vale un euro: lo último que guardó la tarea diaria o, si no, el cambio de la valoración.
  const rateOf = (cur: string): number | null => {
    if (cur === 'EUR') return 1
    const saved = data.valuations
      .filter((v) => v.instrumentId === instrumentId && v.priceCurrency === cur && v.quantity && v.price && v.valueEur > 0)
      .sort((a, b) => a.date.localeCompare(b.date))
      .pop()
    if (saved) return (saved.quantity! * saved.price!) / saved.valueEur
    const noted = [...valuations].reverse().find((v) => v.currency === cur && v.price && v.priceEur)
    return noted ? noted.price! / noted.priceEur! : null
  }
  const toEur = (n: number | null, cur: string) => {
    const rate = rateOf(cur)
    return n != null && rate ? n / rate : null
  }
  const price = last ? toEur(lastPrice, last.currency) ?? last.priceEur : null

  const buys = ops.filter(isBuy)
  const sells = ops.filter(isSell)
  const bought = buys.reduce((s, o) => s + (o.quantity ?? 0), 0)
  const sold = sells.reduce((s, o) => s + (o.quantity ?? 0), 0)
  const held = Math.max(0, bought - sold)
  const paid = buys.reduce((s, o) => s + o.amountEur, 0)
  const cost = bought > 0 ? (held * paid) / bought : paid
  const missingQty = buys.some((o) => o.quantity == null)
  const sharesValue = price != null && held > 0 && !missingQty ? held * price : null
  const sharesGain = sharesValue != null ? sharesValue - cost : null

  const exercises = events.filter((e) => e.type === 'option_exercise')
  const grants: GrantStatus[] = events
    .filter((e) => e.type === 'option_grant')
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((grant) => {
      const total = grant.shares ?? 0
      const strike = nativePrice(grant)
      const strikeEur = toEur(strike, grant.currency) ?? grant.priceEur
      const mine = exercises.filter((e) => e.grantId === grant.id).reduce((s, e) => s + (e.shares ?? 0), 0)
      const vested = vestedAt(grant, today)
      const available = Math.max(0, vested - mine)
      const locked = Math.max(0, total - Math.max(vested, mine))
      const margin = price != null && strikeEur != null ? Math.max(0, price - strikeEur) : null
      return {
        grant,
        total,
        strike,
        strikeEur,
        bought: mine,
        vested,
        available,
        locked,
        next: nextVesting(grant, today),
        end: grant.vestingMonths ? addMonths(grant.date, grant.vestingMonths) : grant.vestingDate,
        availableGain: margin != null ? available * margin : null,
        lockedGain: margin != null ? locked * margin : null,
        pct: price != null && strikeEur ? price / strikeEur - 1 : null,
      }
    })
  const sum = (pick: (g: GrantStatus) => number | null) => grants.reduce((s, g) => s + (pick(g) ?? 0), 0)

  // Lo que se desbloquea en la próxima fecha, juntando todos los paquetes
  const nextDate = grants.map((g) => g.next?.date).filter((d): d is string => Boolean(d)).sort()[0] ?? null
  const nextGrants = grants.filter((g) => nextDate && g.next?.date === nextDate)
  const next = nextDate
    ? {
        date: nextDate,
        shares: nextGrants.reduce((s, g) => s + g.next!.shares, 0),
        costEur: nextGrants.every((g) => g.strikeEur != null) ? nextGrants.reduce((s, g) => s + g.next!.shares * g.strikeEur!, 0) : null,
      }
    : null

  const purchases: Purchase[] = buys.map((op) => {
    const lines = exercises.filter((e) => e.operationId === op.id)
    const weight = lines.reduce((s, e) => s + (e.shares ?? 0) * (nativePrice(e) ?? 0), 0)
    const valueEur = price != null && op.quantity != null ? op.quantity * price : null
    return {
      op,
      lines: lines.map((event) => ({
        event,
        grant: grants.find((g) => g.grant.id === event.grantId)?.grant ?? null,
        // Lo pagado se reparte según lo que costaba cada paquete en su divisa
        costEur: weight > 0 ? (op.amountEur * (event.shares ?? 0) * (nativePrice(event) ?? 0)) / weight : 0,
        valueEur: price != null ? (event.shares ?? 0) * price : null,
      })),
      valueEur,
      gainEur: valueEur != null ? valueEur - op.amountEur : null,
    }
  })

  return {
    events,
    ops,
    buys,
    sells,
    purchases,
    valuations,
    last,
    lastPrice,
    currency,
    rateOf,
    price,
    held,
    cost,
    missingQty,
    sharesValue,
    sharesGain,
    grants,
    granted: sum((g) => g.total),
    available: sum((g) => g.available),
    availableGain: sum((g) => g.availableGain),
    locked: sum((g) => g.locked),
    lockedGain: sum((g) => g.lockedGain),
    next,
  }
}

export type HoldingOp = Pick<Operation, 'date' | 'type' | 'quantity' | 'amountEur'>

/** Acciones que se tenían en una fecha y lo que costaron, a coste medio. Null si a alguna compra le falta el nº. */
export function holdingAt(ops: HoldingOp[], date: string): { quantity: number; investedEur: number } | null {
  let quantity = 0
  let investedEur = 0
  for (const o of [...ops].sort((a, b) => a.date.localeCompare(b.date))) {
    if (o.date > date || !(isBuy(o) || isSell(o))) continue
    if (o.quantity == null) return null
    if (isBuy(o)) {
      quantity += o.quantity
      investedEur += o.amountEur
    } else {
      investedEur -= quantity > 0 ? investedEur * Math.min(1, o.quantity / quantity) : 0
      quantity = Math.max(0, quantity - o.quantity)
    }
  }
  return { quantity, investedEur: round(investedEur) }
}

export type UnlockPoint = {
  /** AAAA-MM, o 'now' para lo que ya se puede comprar hoy */
  key: string
  shares: number
  costEur: number
  valueEur: number
  gainEur: number
  /** Todas las acciones a esa fecha, contando las que ya se tienen y comprando todo lo que se va desbloqueando */
  total: { shares: number; costEur: number; valueEur: number; gainEur: number }
}

/** Mes a mes: qué se desbloquea, cuánto costaría comprarlo y cuánto valdría al último precio conocido. */
export function unlockPlan(s: PrivateSummary, today = new Date().toISOString().slice(0, 10)): UnlockPoint[] {
  const price = s.price
  const grants = s.grants.filter((g) => g.strikeEur != null)
  if (price == null || s.missingQty || grants.length < s.grants.length) return []
  const points: UnlockPoint[] = []
  let total = { shares: s.held, costEur: s.cost }
  const push = (key: string, counts: number[]) => {
    const shares = counts.reduce((a, n) => a + n, 0)
    const costEur = counts.reduce((a, n, i) => a + n * grants[i].strikeEur!, 0)
    if (shares > 0) total = { shares: total.shares + shares, costEur: total.costEur + costEur }
    points.push({
      key,
      shares,
      costEur,
      valueEur: shares * price,
      gainEur: shares * price - costEur,
      total: { ...total, valueEur: total.shares * price, gainEur: total.shares * price - total.costEur },
    })
  }
  if (s.available > 0) push('now', grants.map((g) => g.available))

  const last = grants.map((g) => (g.locked > 0 ? g.end : null)).filter((d): d is string => Boolean(d)).sort().pop()
  const monthStart = `${today.slice(0, 7)}-01`
  let before = grants.map((g) => Math.max(g.vested, g.bought))
  for (let m = 0; last && addMonths(monthStart, m) <= last; m++) {
    const month = addMonths(monthStart, m)
    const monthEnd = new Date(Date.parse(`${addMonths(month, 1)}T12:00:00Z`) - 86400000).toISOString().slice(0, 10)
    const after = grants.map((g, i) => Math.max(before[i], vestedAt(g.grant, monthEnd)))
    const counts = after.map((n, i) => n - before[i])
    before = after
    // El mes en curso solo sale si aún queda algo por desbloquear
    if (m > 0 || counts.some((n) => n > 0)) push(month.slice(0, 7), counts)
  }
  return points
}
