import type { AdminClient } from '@/lib/push'
import { DEFAULT_FILTERS, buildMetrics, filterData } from './analytics'
import { allRows, mapInstrument, mapKind, mapOperation, mapValuation, type Row } from './data'
import { buildEvolution, buildPeriods, buildPositions } from './positions'
import type { InvestmentData } from './types'

/**
 * Lo que ve el widget de inversiones del iPhone. SOLO porcentajes: ni valor, ni ganancia en euros, ni lo invertido,
 * para que no se vea cuánto dinero hay aunque alguien mire la pantalla (o la respuesta del endpoint).
 */
export type InvestmentsWidgetPeriods = { year: number | null; month: number | null; week: number | null }

export type InvestmentsWidgetSummary = {
  /** Fecha de la última foto de la cartera (AAAA-MM-DD) */
  asOf: string | null
  /** Igual que los KPIs de la pantalla principal (toda la cartera actual) */
  total: InvestmentsWidgetPeriods
  /** Por tipo de inversión del usuario (acciones, fondos, cuenta remunerada...), del que más pesa al que menos. Sin no cotizadas. */
  kinds: Array<{ name: string } & InvestmentsWidgetPeriods>
  /** Posiciones que más suben y más bajan en la última semana (sin no cotizadas) */
  movers: { up: Array<{ name: string; week: number }>; down: Array<{ name: string; week: number }> }
  updatedAt: string
}

const MOVERS = 3

// 4 decimales de fracción = 0,01 %: suficiente para el widget
const r4 = (n: number | null) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10000) / 10000)

function periodsOf(data: InvestmentData): InvestmentsWidgetPeriods {
  const periods = buildPeriods(data, buildEvolution(data))
  const pct = (key: string) => r4(periods.find((p) => p.key === key)?.pct ?? null)
  return { year: pct('year'), month: pct('month'), week: pct('week') }
}

/** Carga solo lo necesario (tipos, instrumentos, operaciones y valoraciones) de una persona. Solo lee. */
async function loadData(admin: AdminClient, idUser: string): Promise<InvestmentData> {
  // Las tablas de inversiones no están en los tipos generados de Supabase
  const db = admin as unknown as { from: (table: string) => any }
  const [kindRows, instrumentRows, operationRows, valuationRows] = await Promise.all([
    db.from('pml_dim_inv_kind').select('*').eq('id_user', idUser).order('nu_order').order('ds_name'),
    db.from('pml_dim_inv_instrument').select('*').eq('id_user', idUser).order('ds_name'),
    db.from('gnp_fct_inv_operation').select('*').eq('id_user', idUser).order('dt_operation', { ascending: false }),
    allRows(() => db.from('gnp_fct_inv_valuation').select('*').eq('id_user', idUser).order('dt_valuation').order('id_instrument').order('id_broker')),
  ])
  for (const result of [kindRows, instrumentRows, operationRows, valuationRows]) {
    if (result.error) throw new Error(result.error.message)
  }
  const kinds = ((kindRows.data ?? []) as Row[]).map(mapKind)
  const kindById = new Map(kinds.map((k) => [k.id, k]))
  return {
    brokers: [],
    kinds,
    instruments: ((instrumentRows.data ?? []) as Row[]).map((i) => mapInstrument(i, kindById)),
    operations: ((operationRows.data ?? []) as Row[]).map(mapOperation),
    valuations: ((valuationRows.data ?? []) as Row[]).map(mapValuation),
    theses: [],
    rules: [],
    signals: [],
    reports: [],
    privateEvents: [],
    topics: [],
  }
}

/** Mismos cálculos que la pantalla de Inversiones, reducidos a porcentajes. */
export function summarizeInvestments(data: InvestmentData): Omit<InvestmentsWidgetSummary, 'updatedAt'> {
  const all = buildPositions(data)
  const openKeys = new Set(all.open.map((p) => p.key))
  const view = filterData(data, DEFAULT_FILTERS, openKeys)
  const evolution = buildEvolution(view)
  const firstWithValue = evolution.findIndex((p) => p.value > 0)
  const dates = (firstWithValue > 0 ? evolution.slice(firstWithValue) : evolution).map((p) => p.date)

  // Del que más pesa al que menos (el widget mediano solo enseña los primeros). El peso no sale del servidor.
  const weight = (kindId: string) => all.open.filter((p) => p.instrument.kindId === kindId).reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  const kinds = data.kinds
    .filter((k) => k.base !== 'unlisted')
    .map((k) => ({ kind: k, weight: weight(k.id) }))
    .filter((k) => k.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map(({ kind }) => ({ name: kind.name, ...periodsOf(filterData(data, { ...DEFAULT_FILTERS, kinds: [kind.id] }, openKeys)) }))

  const weekly = buildMetrics(view, buildPositions(view).open, dates)
    .filter((m) => m.position.instrument.kind !== 'unlisted' && m.week.pct != null)
    .map((m) => ({ name: m.position.instrument.name, week: r4(m.week.pct) as number }))
    .sort((a, b) => b.week - a.week)
  const up = weekly.filter((m) => m.week > 0).slice(0, MOVERS)
  const down = weekly
    .filter((m) => m.week < 0)
    .reverse()
    .slice(0, MOVERS)

  return {
    asOf: dates.length ? dates[dates.length - 1] : null,
    total: periodsOf(view),
    kinds,
    movers: { up, down },
  }
}

export async function loadInvestmentsWidgetSummary(admin: AdminClient, idUser: string): Promise<InvestmentsWidgetSummary> {
  const data = await loadData(admin, idUser)
  return { ...summarizeInvestments(data), updatedAt: new Date().toISOString() }
}
