import type { InvestmentData, Operation, Position } from './types'
import { makeValueReader } from './analytics'
import { positionKey } from './positions'

export type CashMonth = {
  /** AAAA-MM: el mes que genera el interés (el pago del día 1 es del mes anterior) */
  month: string
  amount: number
  /** Saldo medio del mes */
  balance: number
  /** Aún no está apuntado el pago: calculado con el saldo de cada día y el tipo de ahora */
  estimated: boolean
}

export type CashMove = {
  id: string
  date: string
  type: 'deposit' | 'withdrawal'
  amount: number
  /** Cuánto cambia el interés de un mes entero por este movimiento, al tipo de ahora */
  monthly: number
  /** El mismo cambio en % (lo que se movió sobre el saldo que había) */
  pct: number | null
}

export type CashIncome = { position: Position; ratePct: number; balance: number; perMonth: number; months: CashMonth[]; moves: CashMove[] }

const MAX_MONTHS = 6
const MAX_MOVES = 4
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10)
const nextMonth = (month: string) => addDays(`${month}-28`, 5).slice(0, 7)

/** Mes que paga un cobro de intereses: el del día 1 es el del mes anterior; el del último día, el de ese mes. */
const earnedMonth = (o: Operation) => addDays(o.date, -15).slice(0, 7)

/** Lo que rinde cada cuenta remunerada: interés al mes con el saldo de hoy, mes a mes, y cómo lo cambia meter o sacar dinero. */
export function buildCashIncome(data: InvestmentData, open: Position[]): CashIncome[] {
  const accounts = open.filter((p) => p.instrument.kind === 'cash_account' && p.instrument.interestPct && p.valueEur != null && p.valueDate)
  if (accounts.length === 0) return []
  const reader = makeValueReader(data)

  return accounts.map((position) => {
    const ratePct = position.instrument.interestPct!
    const balance = position.valueEur!
    const today = position.valueDate!
    const ops = data.operations.filter((o) => positionKey(o.instrumentId, o.broker) === position.key).sort((a, b) => a.date.localeCompare(b.date))
    const balanceAt = (day: string) => (day >= today ? balance : reader.valueAt(position.key, day))

    const paid = new Map<string, number>()
    for (const o of ops) if (o.type === 'interest') paid.set(earnedMonth(o), (paid.get(earnedMonth(o)) ?? 0) + o.amountEur)

    const months: CashMonth[] = []
    const first = ops[0]?.date ?? today
    for (let month = first.slice(0, 7); month <= today.slice(0, 7); month = nextMonth(month)) {
      let sum = 0
      let days = 0
      for (let day = month === first.slice(0, 7) ? first : `${month}-01`; day.startsWith(month); day = addDays(day, 1)) {
        sum += balanceAt(day)
        days++
      }
      const amount = paid.get(month)
      months.push({ month, amount: amount ?? (sum * ratePct) / 100 / 365, balance: sum / days, estimated: amount == null })
    }

    const moves: CashMove[] = []
    for (const o of ops) {
      if (o.type !== 'deposit' && o.type !== 'withdrawal') continue
      const signed = o.type === 'deposit' ? o.amountEur : -o.amountEur
      const before = balanceAt(addDays(o.date, -1))
      moves.push({ id: o.id, date: o.date, type: o.type, amount: o.amountEur, monthly: (signed * ratePct) / 1200, pct: before > 0 ? signed / before : null })
    }

    return { position, ratePct, balance, perMonth: (balance * ratePct) / 1200, months: months.slice(-MAX_MONTHS), moves: moves.reverse().slice(0, MAX_MOVES) }
  })
}
