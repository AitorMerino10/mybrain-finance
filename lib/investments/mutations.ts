import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase as typed } from '@/lib/supabase'
import type { Broker, OperationType } from './types'

// Las tablas de inversiones aún no están en los tipos generados.
const supabase = typed as unknown as SupabaseClient

export function withTimeout<T>(promise: PromiseLike<T>, ms = 25000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Está tardando demasiado. Revisa la conexión y vuelve a probar.')), ms)
    Promise.resolve(promise).then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

function check<T>(result: { data: T; error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

export type OperationInput = {
  instrumentId: string
  broker: Broker
  date: string
  type: OperationType
  quantity: number | null
  price: number | null
  priceCurrency: string | null
  amountEur: number
  feesEur: number
  fxCostEur: number
  taxEur: number
  netEur: number | null
  realizedPnlEur: number | null
  note: string | null
}

export async function addOperation(userId: string, input: OperationInput) {
  check(
    await withTimeout(
      supabase.from('gnp_fct_inv_operation').insert({
        id_user: userId,
        id_instrument: input.instrumentId,
        id_broker: input.broker,
        dt_operation: input.date,
        ds_type: input.type,
        nu_quantity: input.quantity,
        nu_price: input.price,
        ds_price_currency: input.priceCurrency,
        nu_amount_eur: input.amountEur,
        nu_fees_eur: input.feesEur,
        nu_fx_cost_eur: input.fxCostEur,
        nu_tax_eur: input.taxEur,
        nu_net_eur: input.netEur,
        nu_realized_pnl_eur: input.realizedPnlEur,
        ds_note: input.note,
        ds_source: 'Manual (mybrain)',
      }),
    ),
  )
}

const operationRow = (input: OperationInput) => ({
  id_instrument: input.instrumentId,
  id_broker: input.broker,
  dt_operation: input.date,
  ds_type: input.type,
  nu_quantity: input.quantity,
  nu_price: input.price,
  ds_price_currency: input.priceCurrency,
  nu_amount_eur: input.amountEur,
  nu_fees_eur: input.feesEur,
  nu_fx_cost_eur: input.fxCostEur,
  nu_tax_eur: input.taxEur,
  nu_net_eur: input.netEur,
  nu_realized_pnl_eur: input.realizedPnlEur,
  ds_note: input.note,
})

export async function updateOperation(id: string, input: OperationInput) {
  check(await withTimeout(supabase.from('gnp_fct_inv_operation').update(operationRow(input)).eq('id_operation', id)))
}

export async function updateInstrument(
  id: string,
  input: { name: string; kindId: string; isin: string | null; ticker: string | null; terPct: number | null; priceSymbol: string | null; interestPct: number | null; plan: string | null },
) {
  check(
    await withTimeout(
      supabase
        .from('pml_dim_inv_instrument')
        .update({ ds_name: input.name, id_kind: input.kindId, ds_isin: input.isin, ds_ticker: input.ticker, nu_ter_pct: input.terPct, ds_price_symbol: input.priceSymbol, nu_interest_pct: input.interestPct, ds_plan: input.plan })
        .eq('id_instrument', id),
    ),
  )
}

export async function deleteOperation(id: string) {
  check(await withTimeout(supabase.from('gnp_fct_inv_operation').delete().eq('id_operation', id)))
}

export type InstrumentInput = {
  name: string
  isin: string | null
  ticker: string | null
  kindId: string
  currency: string
  isWatchlist?: boolean
  note?: string | null
}

export async function addInstrument(userId: string, input: InstrumentInput): Promise<string> {
  const data = check(
    await withTimeout(
      supabase
        .from('pml_dim_inv_instrument')
        .insert({
          id_user: userId,
          ds_name: input.name,
          ds_isin: input.isin,
          ds_ticker: input.ticker,
          id_kind: input.kindId,
          ds_currency: input.currency,
          is_watchlist: input.isWatchlist ?? false,
          ds_note: input.note ?? null,
        })
        .select('id_instrument')
        .single(),
    ),
  ) as { id_instrument: string }
  return data.id_instrument
}

export async function upsertValuation(
  userId: string,
  input: {
    instrumentId: string
    broker: Broker
    date: string
    valueEur: number
    quantity: number | null
    investedEur: number | null
    /** Precio en su divisa, si no es en euros */
    price?: { amount: number; currency: string }
  },
) {
  check(
    await withTimeout(
      supabase.from('gnp_fct_inv_valuation').upsert(
        {
          id_user: userId,
          id_instrument: input.instrumentId,
          id_broker: input.broker,
          dt_valuation: input.date,
          nu_value_eur: input.valueEur,
          nu_quantity: input.quantity,
          nu_price: input.price ? input.price.amount : input.quantity ? Math.round((input.valueEur / input.quantity) * 10000) / 10000 : null,
          ds_price_currency: input.price ? input.price.currency : input.quantity ? 'EUR' : null,
          nu_invested_eur: input.investedEur,
          ds_source: 'Manual (mybrain)',
        },
        { onConflict: 'id_user,id_instrument,id_broker,dt_valuation' },
      ),
    ),
  )
}

export async function deleteValuation(instrumentId: string, broker: Broker, date: string) {
  check(await withTimeout(supabase.from('gnp_fct_inv_valuation').delete().eq('id_instrument', instrumentId).eq('id_broker', broker).eq('dt_valuation', date)))
}

export async function setSignalState(id: string, patch: { isRead?: boolean; isArchived?: boolean; isFavorite?: boolean }) {
  const row: Record<string, boolean> = {}
  if (patch.isRead !== undefined) row.is_read = patch.isRead
  if (patch.isFavorite !== undefined) row.is_favorite = patch.isFavorite
  if (patch.isArchived !== undefined) row.is_archived = patch.isArchived
  check(await withTimeout(supabase.from('gnp_fct_inv_signal').update(row).eq('id_signal', id)))
}

export type PrivateEventInput = {
  instrumentId: string
  date: string
  type: 'option_grant' | 'option_exercise' | 'valuation'
  shares: number | null
  currency: string
  price: number | null
  priceEur: number | null
  companyValuationEur: number | null
  round: string | null
  vestingDate: string | null
  vestingMonths: number | null
  cliffMonths: number | null
  note: string | null
}

const privateRow = (input: PrivateEventInput) => ({
  id_instrument: input.instrumentId,
  dt_event: input.date,
  ds_type: input.type,
  nu_shares: input.shares,
  ds_currency: input.currency,
  nu_price: input.price,
  nu_price_eur: input.priceEur,
  nu_company_valuation_eur: input.companyValuationEur,
  ds_round: input.round,
  dt_vesting: input.vestingDate,
  nu_vesting_months: input.vestingMonths,
  nu_cliff_months: input.cliffMonths,
  ds_note: input.note,
})

export async function addPrivateEvent(userId: string, input: PrivateEventInput) {
  check(await withTimeout(supabase.from('gnp_fct_inv_private_event').insert({ id_user: userId, ...privateRow(input) })))
}

export async function updatePrivateEvent(id: string, input: PrivateEventInput) {
  check(await withTimeout(supabase.from('gnp_fct_inv_private_event').update(privateRow(input)).eq('id_event', id)))
}

export async function deletePrivateEvent(id: string) {
  check(await withTimeout(supabase.from('gnp_fct_inv_private_event').delete().eq('id_event', id)))
}

export type OptionPurchaseInput = {
  instrumentId: string
  broker: Broker
  date: string
  currency: string
  /** Opciones compradas de cada paquete, con su precio de ejercicio en la divisa */
  lines: { grantId: string; shares: number; price: number }[]
  paidEur: number
  benefitInKindEur: number | null
  benefitTaxEur: number | null
  taxNote: string | null
  note: string | null
  isDateApprox: boolean
}

/**
 * Guarda una compra de opciones: una sola operación con lo pagado y sus impuestos, y una línea por paquete.
 * Al editar, las líneas nuevas entran antes de quitar las viejas para no quedarnos sin ninguna si algo falla.
 */
export async function saveOptionPurchase(userId: string, input: OptionPurchaseInput, operationId: string | null = null) {
  const quantity = input.lines.reduce((s, l) => s + l.shares, 0)
  const total = input.lines.reduce((s, l) => s + l.shares * l.price, 0)
  const row = {
    id_instrument: input.instrumentId,
    id_broker: input.broker,
    dt_operation: input.date,
    is_date_approx: input.isDateApprox,
    ds_type: 'buy',
    nu_quantity: quantity,
    nu_price: quantity > 0 ? Math.round((total / quantity) * 1e6) / 1e6 : null,
    ds_price_currency: input.currency,
    nu_amount_eur: input.paidEur,
    nu_benefit_in_kind_eur: input.benefitInKindEur,
    nu_benefit_tax_eur: input.benefitTaxEur,
    ds_tax_note: input.taxNote,
    ds_note: input.note,
  }
  const lines = (id: string) =>
    input.lines.map((l) => ({
      id_user: userId,
      id_instrument: input.instrumentId,
      dt_event: input.date,
      ds_type: 'option_exercise',
      nu_shares: l.shares,
      ds_currency: input.currency,
      nu_price: l.price,
      id_grant: l.grantId,
      id_operation: id,
    }))

  if (operationId) {
    const old = check(await withTimeout(supabase.from('gnp_fct_inv_private_event').select('id_event').eq('id_operation', operationId))) as { id_event: string }[]
    check(await withTimeout(supabase.from('gnp_fct_inv_operation').update(row).eq('id_operation', operationId)))
    check(await withTimeout(supabase.from('gnp_fct_inv_private_event').insert(lines(operationId))))
    if (old.length > 0) check(await withTimeout(supabase.from('gnp_fct_inv_private_event').delete().in('id_event', old.map((e) => e.id_event))))
    return
  }
  const created = check(
    await withTimeout(
      supabase
        .from('gnp_fct_inv_operation')
        .insert({ id_user: userId, ...row, ds_source: 'Manual (mybrain)' })
        .select('id_operation')
        .single(),
    ),
  ) as { id_operation: string }
  try {
    check(await withTimeout(supabase.from('gnp_fct_inv_private_event').insert(lines(created.id_operation))))
  } catch (error) {
    await deleteOperation(created.id_operation)
    throw error
  }
}

// Listas configurables: brókers y tipos de inversión
export type ListItemInput = { name: string; color: string; order: number }

export async function addBroker(userId: string, input: ListItemInput) {
  check(await withTimeout(supabase.from('pml_dim_inv_broker').insert({ id_user: userId, ds_name: input.name, ds_color: input.color, nu_order: input.order })))
}
export async function updateBroker(id: string, input: ListItemInput) {
  check(await withTimeout(supabase.from('pml_dim_inv_broker').update({ ds_name: input.name, ds_color: input.color, nu_order: input.order }).eq('id_broker', id)))
}
export async function deleteBroker(id: string) {
  check(await withTimeout(supabase.from('pml_dim_inv_broker').delete().eq('id_broker', id)))
}
export async function addKind(userId: string, input: ListItemInput & { base: string }) {
  check(
    await withTimeout(
      supabase.from('pml_dim_inv_kind').insert({ id_user: userId, ds_name: input.name, ds_base: input.base, ds_color: input.color, nu_order: input.order }),
    ),
  )
}
export async function updateKind(id: string, input: ListItemInput & { base: string }) {
  check(
    await withTimeout(
      supabase.from('pml_dim_inv_kind').update({ ds_name: input.name, ds_base: input.base, ds_color: input.color, nu_order: input.order }).eq('id_kind', id),
    ),
  )
}
export async function deleteKind(id: string) {
  check(await withTimeout(supabase.from('pml_dim_inv_kind').delete().eq('id_kind', id)))
}

/** Empieza a seguir una señal: crea el tema y cuelga de él la señal de origen. */
export async function followSignal(userId: string, signal: { id: string; title: string; subject: string | null; instrumentId: string | null }) {
  const title = signal.subject && !signal.title.toLowerCase().includes(signal.subject.toLowerCase()) ? `${signal.subject}: ${signal.title}` : signal.title
  const topic = check(
    await withTimeout(
      supabase
        .from('gnp_fct_inv_topic')
        .insert({ id_user: userId, ds_title: title.slice(0, 200), id_instrument: signal.instrumentId, id_signal_origin: signal.id })
        .select('id_topic')
        .single(),
    ),
  ) as { id_topic: string }
  check(await withTimeout(supabase.from('gnp_fct_inv_signal').update({ id_topic: topic.id_topic }).eq('id_signal', signal.id)))
}

export async function updateTopic(id: string, patch: { title?: string; note?: string | null; status?: 'following' | 'closed' }) {
  const row: Record<string, string | null> = {}
  if (patch.title !== undefined) row.ds_title = patch.title
  if (patch.note !== undefined) row.ds_note = patch.note
  if (patch.status !== undefined) row.ds_status = patch.status
  check(await withTimeout(supabase.from('gnp_fct_inv_topic').update(row).eq('id_topic', id)))
}
