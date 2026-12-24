import { buildLedgers, positionKey } from './positions'
import type { InvestmentData, Operation } from './types'
import type { PriceSeries } from './yahoo'

/** Marca de las valoraciones que guarda la tarea diaria. Solo se reescriben o borran las que la llevan. */
export const AUTO_SOURCE = 'Automático'

/** Un salto mayor que esto de un día para otro casi siempre es un split o un dato malo: no se guarda. */
const MAX_JUMP = 0.35

export type SavedValuation = { instrumentId: string; broker: string; date: string; valueEur: number; price: number | null; source: string | null }

export type DailyRow = {
  instrumentId: string
  broker: string
  date: string
  quantity: number | null
  price: number | null
  currency: string | null
  valueEur: number
  investedEur: number
  source: string
}

export type CompanyPrice = { date: string; price: number; currency: string }

export type DailyInput = {
  instruments: InvestmentData['instruments']
  operations: Operation[]
  saved: SavedValuation[]
  /** Precios y código usado, por instrumento */
  prices: Map<string, PriceSeries & { symbol: string }>
  /** Empresas no cotizadas: valoraciones apuntadas a mano, por instrumento */
  companyPrices?: Map<string, CompanyPrice[]>
  /** Cuántas unidades de cada divisa vale un euro */
  fx: Map<string, PriceSeries>
  /** Primer día que se recalcula y último día posible (AAAA-MM-DD) */
  from: string
  today: string
}

const IN = ['buy', 'subscription', 'transfer_in', 'deposit']
const OUT = ['sell', 'redemption', 'transfer_out', 'withdrawal']
const isAuto = (v: SavedValuation) => Boolean(v.source?.startsWith(AUTO_SOURCE))
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d
const nextDay = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)

/**
 * Valor de cada posición abierta en cada día con precio.
 * - Acciones y ETFs: títulos × cierre, en euros con el cambio de ese día.
 * - Fondos (no sabemos las participaciones): se parte del último valor conocido y se mueve con su valor liquidativo.
 * - Cuenta remunerada: último saldo + ingresos − retiradas + interés anual repartido por días.
 * - No cotizadas: acciones × última valoración apuntada, en euros con el cambio de ese día. Sin valoración no se tocan.
 * Cada posición solo tiene fila los días que tiene precio; las pantallas usan el último valor conocido.
 */
export function computeDailyValues(input: DailyInput): { rows: DailyRow[]; stale: Array<{ instrumentId: string; broker: string; date: string }>; warnings: string[] } {
  const rows: DailyRow[] = []
  const stale: Array<{ instrumentId: string; broker: string; date: string }> = []
  const warnings: string[] = []
  const instruments = new Map(input.instruments.map((i) => [i.id, i]))
  const base = { brokers: [], kinds: [], instruments: input.instruments, valuations: [], theses: [], rules: [], signals: [], reports: [], privateEvents: [], topics: [] }

  // Estado de las posiciones a cierre de cada día
  const ledgerCache = new Map<string, ReturnType<typeof buildLedgers>>()
  const ledgerAt = (key: string, date: string) => {
    let ledgers = ledgerCache.get(date)
    if (!ledgers) {
      ledgers = buildLedgers({ ...base, operations: input.operations.filter((o) => o.date <= date) })
      ledgerCache.set(date, ledgers)
    }
    return ledgers.get(key)
  }

  const keys = Array.from(new Set(input.operations.map((o) => positionKey(o.instrumentId, o.broker))))
  const marketDays = new Set<string>()
  keys.forEach((key) => input.prices.get(key.split('|')[0])?.closes.forEach((c) => marketDays.add(c.date)))

  for (const key of keys) {
    const [instrumentId, broker] = key.split('|')
    const instrument = instruments.get(instrumentId)
    if (!instrument || instrument.isWatchlist) continue
    const companyPrices = input.companyPrices?.get(instrumentId) ?? []
    if (instrument.kind === 'unlisted' && companyPrices.length === 0) continue

    const saved = input.saved.filter((v) => positionKey(v.instrumentId, v.broker) === key).sort((a, b) => a.date.localeCompare(b.date))
    // Punto de partida: lo último guardado a mano o de un extracto, o lo automático ya cerrado
    const anchor = saved.filter((v) => !isAuto(v) || v.date < input.from).pop() ?? null
    const after = (date: string) => date >= input.from && date <= input.today && (!anchor || date > anchor.date)
    const ops = input.operations.filter((o) => positionKey(o.instrumentId, o.broker) === key && (!anchor || o.date > anchor.date)).sort((a, b) => a.date.localeCompare(b.date))
    const mine: DailyRow[] = []
    const add = (date: string, value: number, extra: Pick<DailyRow, 'quantity' | 'price' | 'currency' | 'source'>) => {
      const ledger = ledgerAt(key, date)
      if (after(date) && ledger?.open && value >= 0) mine.push({ instrumentId, broker, date, valueEur: round(value), investedEur: round(ledger.invested), ...extra })
    }

    if (instrument.kind === 'cash_account') {
      const first = anchor?.date ?? ops[0]?.date
      if (first) {
        const daily = (instrument.interestPct ?? 0) / 100 / 365
        let balance = anchor?.valueEur ?? 0
        for (let day = anchor ? nextDay(first) : first; day <= input.today; day = nextDay(day)) {
          balance += balance * daily
          for (const o of ops) {
            if (o.date !== day) continue
            if (IN.includes(o.type)) balance += o.amountEur
            else if (OUT.includes(o.type)) balance -= o.amountEur
          }
          if (marketDays.has(day)) {
            const how = instrument.interestPct ? `interés estimado al ${String(instrument.interestPct).replace('.', ',')} % anual` : 'sin interés indicado'
            add(day, Math.max(0, balance), { quantity: null, price: null, currency: null, source: `${AUTO_SOURCE} · saldo con ingresos y retiradas, ${how}` })
          }
        }
      }
    } else if (instrument.kind === 'unlisted') {
      const ordered = [...companyPrices].sort((a, b) => a.date.localeCompare(b.date))
      for (const day of Array.from(marketDays).sort()) {
        const last = ordered.filter((p) => p.date <= day).pop()
        const quantity = ledgerAt(key, day)?.quantity
        if (!last || !quantity) continue
        const rate = last.currency === 'EUR' ? 1 : input.fx.get(last.currency)?.closes.filter((c) => c.date <= day).pop()?.close
        if (rate) add(day, (quantity * last.price) / rate, { quantity, price: last.price, currency: last.currency, source: `${AUTO_SOURCE} · última valoración de la empresa` })
      }
    } else {
      const series = input.prices.get(instrumentId)
      const fx = series && series.currency !== 'EUR' ? input.fx.get(series.currency) : null
      const eur = (close: number, date: string) => {
        if (!series || series.currency === 'EUR') return close
        const rate = fx?.closes.filter((c) => c.date <= date).pop()?.close
        return rate ? close / rate : null
      }
      const closes = (series?.closes ?? [])
        .map((c) => ({ ...c, eur: eur(c.close, c.date) }))
        .filter((c): c is { date: string; close: number; eur: number } => c.eur != null)

      // Fondos: participaciones equivalentes en el punto de partida
      let units: number | null = 0
      if (anchor) {
        const past = closes.filter((c) => c.date <= anchor.date)
        // Con el precio guardado sabemos de qué día era el extracto; sin él, suele ser el del día anterior
        const same = anchor.price != null ? past.filter((c) => Math.abs(c.close / anchor.price! - 1) < 1e-4).pop() : undefined
        const ref = same ?? past.filter((c) => c.date < anchor.date).pop()
        units = ref ? anchor.valueEur / ref.eur : null
      }
      const days = Array.from(new Set([...closes.filter((c) => !anchor || c.date > anchor.date).map((c) => c.date), ...ops.map((o) => o.date)])).sort()
      let lastValue = anchor?.valueEur ?? 0
      let previous = anchor ? closes.filter((c) => c.date <= anchor.date).pop() ?? null : null
      let pendingIn = 0
      let blocked = false
      for (const day of days) {
        const close = closes.find((c) => c.date === day)
        let entered = 0
        for (const o of ops) {
          if (o.date !== day) continue
          if (OUT.includes(o.type) && !ledgerAt(key, day)?.open) {
            units = 0
            pendingIn = 0
            lastValue = 0
          } else if (IN.includes(o.type)) entered += o.amountEur - o.feesEur - o.fxCostEur
        }
        pendingIn += entered
        const ledger = ledgerAt(key, day)
        const byQuantity = ledger?.quantity != null && ledger.quantity > 0
        if (close && series) {
          if (previous && Math.abs(close.close / previous.close - 1) > MAX_JUMP) blocked = true
          previous = close
          if (blocked) continue
          if (units != null) units += pendingIn / close.eur
          pendingIn = 0
          const held = byQuantity ? ledger!.quantity! : units
          if (held == null) continue
          lastValue = held * close.eur
          add(day, lastValue, {
            quantity: round(held, 6),
            price: round(close.close, 6),
            currency: series.currency,
            source: `${AUTO_SOURCE} · Yahoo Finance ${series.symbol}${byQuantity ? '' : ', a partir del último valor conocido'}`,
          })
        } else if (entered > 0) {
          // Compra sin precio todavía: a lo que costó, para que no parezca una pérdida
          lastValue += entered
          add(day, lastValue, { quantity: null, price: null, currency: null, source: `${AUTO_SOURCE} · al coste hasta que se publique el precio` })
        }
      }
      if (ledgerAt(key, input.today)?.open) {
        if (!series) warnings.push(`${instrument.name}: sin precio en Yahoo Finance`)
        else if (blocked) warnings.push(`${instrument.name}: salto de precio raro (¿split?), revisar a mano`)
        else if (units == null && ledgerAt(key, input.today)?.quantity == null) warnings.push(`${instrument.name}: sin punto de partida para calcular el valor`)
      }
    }

    rows.push(...mine)
    // Lo automático que sobra: días en los que la posición ya estaba vendida
    saved.filter((v) => isAuto(v) && after(v.date) && !ledgerAt(key, v.date)?.open).forEach((v) => stale.push({ instrumentId, broker, date: v.date }))
  }
  return { rows, stale, warnings }
}
