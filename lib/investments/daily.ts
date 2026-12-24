import type { AdminClient } from '@/lib/push'
import { AUTO_SOURCE, computeDailyValues, type CompanyPrice, type SavedValuation } from './daily-values'
import { allRows, mapInstrument, mapKind, mapOperation, type Row } from './data'
import { buildLedgers } from './positions'
import { fetchPrices, findSymbol, type PriceSeries } from './yahoo'

/** Días que se recalculan en cada pasada: cubre los fondos que publican tarde y las pasadas que fallen. */
const WINDOW_DAYS = 10

export type DailyResult = { ok: boolean; saved: number; removed: number; lastDate: string | null; warnings: string[] }

const daysAgo = (now: Date, days: number) => new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10)

/** Actualiza el valor diario de las inversiones de todas las personas que tengan. */
export async function updateDailyValuations(admin: AdminClient, { dryRun = false, now = new Date() } = {}): Promise<DailyResult> {
  // Las tablas de inversiones no están en los tipos generados de Supabase
  const db = admin as unknown as { from: (table: string) => any }
  const must = <T,>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message)
    return r.data
  }
  const instrumentRows = must<Row[]>(await allRows(() => db.from('pml_dim_inv_instrument').select('*').eq('is_watchlist', false).order('id_instrument')))
  const users = Array.from(new Set(instrumentRows.map((i) => String(i.id_user))))
  const total: DailyResult = { ok: true, saved: 0, removed: 0, lastDate: null, warnings: [] }

  // El mismo valor puede estar en varias carteras: cada precio se pide una vez
  const cache = new Map<string, Promise<PriceSeries>>()
  const prices = (symbol: string) => {
    if (!cache.has(symbol)) cache.set(symbol, fetchPrices(symbol, now))
    return cache.get(symbol)!
  }

  for (const idUser of users) {
    try {
      const [kindRows, operationRows, valuationRows, companyRows] = await Promise.all([
        db.from('pml_dim_inv_kind').select('*').eq('id_user', idUser),
        allRows(() => db.from('gnp_fct_inv_operation').select('*').eq('id_user', idUser).order('dt_operation').order('id_operation')),
        allRows(() => db.from('gnp_fct_inv_valuation').select('*').eq('id_user', idUser).order('dt_valuation').order('id_valuation')),
        db.from('gnp_fct_inv_private_event').select('*').eq('id_user', idUser).eq('ds_type', 'valuation').order('dt_event'),
      ])
      const kindById = new Map((must<Row[]>(kindRows) ?? []).map(mapKind).map((k) => [k.id, k]))
      const instruments = instrumentRows.filter((i) => i.id_user === idUser).map((i) => mapInstrument(i, kindById))
      const today = now.toISOString().slice(0, 10)
      const operations = must(operationRows).map(mapOperation).filter((o) => o.date <= today)
      const saved: SavedValuation[] = must(valuationRows).map((v) => ({
        instrumentId: String(v.id_instrument),
        broker: String(v.id_broker),
        date: String(v.dt_valuation),
        valueEur: Number(v.nu_value_eur),
        price: v.nu_price == null ? null : Number(v.nu_price),
        source: v.ds_source == null ? null : String(v.ds_source),
      }))

      const companyPrices = new Map<string, CompanyPrice[]>()
      for (const e of must<Row[]>(companyRows) ?? []) {
        const currency = String(e.ds_currency ?? 'EUR')
        const price = e.nu_price ?? (currency === 'EUR' ? e.nu_price_eur : null)
        if (price == null) continue
        const id = String(e.id_instrument)
        companyPrices.set(id, [...(companyPrices.get(id) ?? []), { date: String(e.dt_event), price: Number(price), currency }])
      }

      const from = daysAgo(now, WINDOW_DAYS)
      // Hace falta el precio de lo que sigue abierto o se cerró dentro de la ventana
      const needed = new Set<string>()
      buildLedgers({ brokers: [], kinds: [], instruments, operations, valuations: [], theses: [], rules: [], signals: [], reports: [], privateEvents: [], topics: [] }).forEach((l) => {
        if (l.open || (l.closedOn && l.closedOn >= from)) needed.add(l.instrumentId)
      })

      const found = new Map<string, PriceSeries & { symbol: string }>()
      const priced = instruments.filter((i) => needed.has(i.id) && i.kind !== 'cash_account' && i.kind !== 'unlisted')
      await Promise.all(
        priced.map(async (i) => {
          try {
            let symbol = i.priceSymbol ?? i.ticker
            if (!symbol && i.isin) {
              symbol = await findSymbol(i.isin)
              if (symbol && !dryRun) await db.from('pml_dim_inv_instrument').update({ ds_price_symbol: symbol }).eq('id_instrument', i.id).is('ds_price_symbol', null)
            }
            if (symbol) found.set(i.id, { ...(await prices(symbol)), symbol })
          } catch (error) {
            console.error('Sin precio para un instrumento', i.id, error)
          }
        }),
      )
      const fx = new Map<string, PriceSeries>()
      const companyCurrencies = Array.from(companyPrices.values()).flat().map((p) => p.currency)
      for (const currency of Array.from(new Set([...Array.from(found.values(), (s) => s.currency), ...companyCurrencies]))) {
        if (currency !== 'EUR') fx.set(currency, await prices(`EUR${currency}=X`))
      }
      if (priced.length > 0 && found.size === 0) total.ok = false

      const { rows, stale, warnings } = computeDailyValues({ instruments, operations, saved, prices: found, companyPrices, fx, from, today })
      total.warnings.push(...warnings)
      if (!dryRun && rows.length > 0) {
        must(
          await db.from('gnp_fct_inv_valuation').upsert(
            rows.map((r) => ({
              id_user: idUser,
              id_instrument: r.instrumentId,
              id_broker: r.broker,
              dt_valuation: r.date,
              nu_quantity: r.quantity,
              nu_price: r.price,
              ds_price_currency: r.currency,
              nu_value_eur: r.valueEur,
              nu_invested_eur: r.investedEur,
              ds_source: r.source,
            })),
            { onConflict: 'id_user,id_instrument,id_broker,dt_valuation' },
          ),
        )
      }
      if (!dryRun) {
        for (const s of stale) {
          must(
            await db
              .from('gnp_fct_inv_valuation')
              .delete()
              .eq('id_user', idUser)
              .eq('id_instrument', s.instrumentId)
              .eq('id_broker', s.broker)
              .eq('dt_valuation', s.date)
              .like('ds_source', `${AUTO_SOURCE}%`),
          )
        }
      }
      total.saved += rows.length
      total.removed += stale.length
      for (const r of rows) if (!total.lastDate || r.date > total.lastDate) total.lastDate = r.date
    } catch (error) {
      console.error('Error actualizando las inversiones de una persona', idUser, error)
      total.ok = false
    }
  }
  return total
}
