import type { SupabaseClient } from '@supabase/supabase-js'
import type { AgentKey, Broker, BrokerDef, Instrument, InvestmentData, InstrumentKind, KindDef, Operation, OperationType, PrivateEventType, Valuation } from './types'

// Las tablas de inversiones aún no están en los tipos generados de Supabase.
type Loose = SupabaseClient
export type Row = Record<string, unknown>

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))
const str = (v: unknown) => (v === null || v === undefined ? null : String(v))

/** Supabase devuelve como mucho 1000 filas por consulta: pide por páginas hasta tenerlas todas. */
export async function allRows(query: () => any): Promise<{ data: Row[]; error: { message: string } | null }> {
  const data: Row[] = []
  for (let from = 0; ; from += 1000) {
    const { data: page, error } = await query().range(from, from + 999)
    if (error) return { data, error }
    data.push(...((page ?? []) as Row[]))
    if (!page || page.length < 1000) return { data, error: null }
  }
}

/** Pasa las filas de la base de datos a los tipos de la app (también lo usa el widget del iPhone). */
export function mapInstrument(i: Row, kindById: Map<string, KindDef>): Instrument {
  return {
    id: String(i.id_instrument),
    name: String(i.ds_name),
    isin: str(i.ds_isin),
    ticker: str(i.ds_ticker),
    kind: kindById.get(String(i.id_kind))?.base ?? 'stock',
    kindId: String(i.id_kind),
    kindName: kindById.get(String(i.id_kind))?.name ?? '—',
    currency: String(i.ds_currency ?? 'EUR'),
    terPct: num(i.nu_ter_pct),
    incentivePct: num(i.nu_incentive_pct),
    priceSymbol: str(i.ds_price_symbol),
    interestPct: num(i.nu_interest_pct),
    plan: str(i.ds_plan),
    note: str(i.ds_note),
    isWatchlist: Boolean(i.is_watchlist),
  }
}

export function mapOperation(o: Row): Operation {
  return {
    id: String(o.id_operation),
    instrumentId: String(o.id_instrument),
    broker: String(o.id_broker) as Broker,
    date: String(o.dt_operation),
    isDateApprox: Boolean(o.is_date_approx),
    type: o.ds_type as OperationType,
    quantity: num(o.nu_quantity),
    price: num(o.nu_price),
    priceCurrency: str(o.ds_price_currency),
    amountEur: Number(o.nu_amount_eur ?? 0),
    feesEur: Number(o.nu_fees_eur ?? 0),
    fxCostEur: Number(o.nu_fx_cost_eur ?? 0),
    taxEur: Number(o.nu_tax_eur ?? 0),
    netEur: num(o.nu_net_eur),
    realizedPnlEur: num(o.nu_realized_pnl_eur),
    note: str(o.ds_note),
    source: str(o.ds_source),
    benefitInKindEur: num(o.nu_benefit_in_kind_eur),
    benefitTaxEur: num(o.nu_benefit_tax_eur),
    taxNote: str(o.ds_tax_note),
  }
}

export function mapValuation(v: Row): Valuation {
  return {
    instrumentId: String(v.id_instrument),
    broker: String(v.id_broker) as Broker,
    date: String(v.dt_valuation),
    quantity: num(v.nu_quantity),
    price: num(v.nu_price),
    priceCurrency: str(v.ds_price_currency),
    valueEur: Number(v.nu_value_eur ?? 0),
    investedEur: num(v.nu_invested_eur),
  }
}

export function mapKind(k: Row): KindDef {
  return {
    id: String(k.id_kind),
    name: String(k.ds_name),
    base: k.ds_base as InstrumentKind,
    color: String(k.ds_color ?? '#5E636E'),
    order: Number(k.nu_order ?? 0),
  }
}

export async function getInvestmentData(client: SupabaseClient<never> | SupabaseClient, userId: string, { readOnly = false } = {}): Promise<InvestmentData> {
  const supabase = client as unknown as Loose
  const loadLists = () =>
    Promise.all([
      supabase.from('pml_dim_inv_broker').select('*').eq('id_user', userId).order('nu_order').order('ds_name'),
      supabase.from('pml_dim_inv_kind').select('*').eq('id_user', userId).order('nu_order').order('ds_name'),
    ])
  let [brokerRows, kindRows] = await loadLists()
  if (brokerRows.error) throw brokerRows.error
  if (kindRows.error) throw kindRows.error
  // Usuario nuevo: listas por defecto
  if (!readOnly && ((brokerRows.data ?? []).length === 0 || (kindRows.data ?? []).length === 0)) {
    await supabase.rpc('inv_seed_defaults')
    ;[brokerRows, kindRows] = await loadLists()
  }
  const brokers: BrokerDef[] = ((brokerRows.data ?? []) as Row[]).map((b) => ({
    id: String(b.id_broker),
    name: String(b.ds_name),
    color: String(b.ds_color ?? '#5E636E'),
    order: Number(b.nu_order ?? 0),
  }))
  const kinds: KindDef[] = ((kindRows.data ?? []) as Row[]).map(mapKind)
  const kindById = new Map(kinds.map((k) => [k.id, k]))
  const [instruments, operations, valuations, theses, rules, signals, reports, privateEvents, topics] = await Promise.all([
    supabase.from('pml_dim_inv_instrument').select('*').eq('id_user', userId).order('ds_name'),
    supabase.from('gnp_fct_inv_operation').select('*').eq('id_user', userId).order('dt_operation', { ascending: false }).order('dt_created', { ascending: false }),
    // Hay una valoración por posición y día: sin paginar, Supabase cortaría las más recientes
    allRows(() => supabase.from('gnp_fct_inv_valuation').select('*').eq('id_user', userId).order('dt_valuation').order('id_instrument').order('id_broker')),
    supabase.from('pml_dim_inv_thesis').select('*').eq('id_user', userId),
    supabase.from('pml_cfg_inv_rule').select('*').eq('id_user', userId).order('nu_order'),
    supabase.from('gnp_fct_inv_signal').select('*').eq('id_user', userId).eq('is_archived', false).order('dt_signal', { ascending: false }).limit(300),
    supabase.from('gnp_fct_inv_report').select('*').eq('id_user', userId).order('dt_report', { ascending: false }).limit(200),
    supabase.from('gnp_fct_inv_private_event').select('*').eq('id_user', userId).order('dt_event'),
    supabase.from('gnp_fct_inv_topic').select('*').eq('id_user', userId).order('dt_created', { ascending: false }),
  ])

  for (const result of [instruments, operations, valuations, theses, rules, signals, reports, privateEvents, topics]) {
    if (result.error) throw result.error
  }

  const rows = (r: { data: unknown }) => (r.data ?? []) as Row[]

  return {
    brokers,
    kinds,
    instruments: rows(instruments).map((i) => mapInstrument(i, kindById)),
    operations: rows(operations).map(mapOperation),
    valuations: rows(valuations).map(mapValuation),
    theses: rows(theses).map((t) => ({
      id: String(t.id_thesis),
      instrumentId: String(t.id_instrument),
      thesis: String(t.ds_thesis),
      conditions: (t.ds_conditions as string[] | null) ?? [],
      maxWeightPct: num(t.nu_max_weight_pct),
      reviewDate: str(t.dt_review),
      status: (t.ds_status as 'active') ?? 'active',
    })),
    rules: rows(rules).map((r) => ({ id: String(r.id_rule), order: Number(r.nu_order ?? 0), rule: String(r.ds_rule) })),
    signals: rows(signals).map((s) => ({
      id: String(s.id_signal),
      date: String(s.dt_signal),
      agent: s.ds_agent as AgentKey,
      instrumentId: str(s.id_instrument),
      subject: str(s.ds_subject),
      title: String(s.ds_title),
      summary: String(s.ds_summary),
      impact: (s.ds_impact as 'neutral') ?? 'neutral',
      action: (s.ds_action as 'none') ?? 'none',
      confidence: (s.ds_confidence as 'medium') ?? 'medium',
      horizon: str(s.ds_horizon),
      urls: (s.ds_urls as string[] | null) ?? [],
      isRead: Boolean(s.is_read),
      isFavorite: Boolean(s.is_favorite),
      topicId: str(s.id_topic),
    })),
    topics: rows(topics).map((t) => ({
      id: String(t.id_topic),
      created: String(t.dt_created),
      title: String(t.ds_title),
      note: str(t.ds_note),
      instrumentId: str(t.id_instrument),
      originSignalId: str(t.id_signal_origin),
      status: t.ds_status === 'closed' ? 'closed' : 'following',
      lastUpdate: str(t.ds_last_update),
      lastChecked: str(t.dt_last_checked),
    })),
    reports: rows(reports).map((r) => ({
      id: String(r.id_report),
      date: String(r.dt_report),
      agent: r.ds_agent as AgentKey,
      title: String(r.ds_title),
      body: String(r.ds_body),
    })),
    privateEvents: rows(privateEvents).map((e) => ({
      id: String(e.id_event),
      instrumentId: String(e.id_instrument),
      date: String(e.dt_event),
      type: e.ds_type as PrivateEventType,
      shares: num(e.nu_shares),
      currency: String(e.ds_currency ?? 'EUR'),
      price: num(e.nu_price),
      priceEur: num(e.nu_price_eur),
      companyValuationEur: num(e.nu_company_valuation_eur),
      round: str(e.ds_round),
      vestingDate: str(e.dt_vesting),
      vestingMonths: num(e.nu_vesting_months),
      cliffMonths: num(e.nu_cliff_months),
      grantId: str(e.id_grant),
      operationId: str(e.id_operation),
      note: str(e.ds_note),
    })),
  }
}
