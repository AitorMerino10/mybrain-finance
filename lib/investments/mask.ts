import { buildPositions } from './positions'
import type { InvestmentData } from './types'

/**
 * Modo oculto: copia de los datos sin ningún importe real.
 * - Todos los importes y nº de títulos se multiplican por el mismo factor (la cartera pasa a «valer» 1.000.000),
 *   así los porcentajes, pesos e índices salen igual pero no queda ninguna cifra verdadera en pantalla.
 * - En los textos (señales, informes, notas, tesis…) se tapan los importes y el nº de títulos.
 * Es solo para mirar: nunca hay que guardar nada a partir de estos datos.
 */
const FAKE_TOTAL = 1_000_000

const NUM = String.raw`\d+(?:[.,  ]\d+)*`
const RANGE = String.raw`[+−-]?${NUM}(?:\s?(?:-|–|—|a|y|o|u|/)\s?[+−-]?${NUM})?`
// «35 mil M€», «1.200 millones de euros»: cifras de empresas y de mercado, no de la cartera. Se dejan.
const UNIT = String.raw`€|euros?\b|eur\b|\$|d[oó]lares\b|usd\b|£|libras\b|gbp\b|chf\b|francos\b`
const COUNT = String.raw`t[ií]tulos?\b|acci[oó]n(?:es)?\b|participaci[oó]n(?:es)?\b|opci[oó]n(?:es)?\b`
const AFTER = new RegExp(String.raw`(?<![\d.,])${RANGE}(\**\s?(?:mil|k)?\s?(?:de\s)?)(${UNIT}|${COUNT})`, 'gi')
const BEFORE = new RegExp(String.raw`(€|\$|£|\b(?:EUR|USD|GBP|CHF)\b)\s?${RANGE}(?![.,]?\d)(?!\s?(?:mil\s)?(?:M\b|MM\b|B\b|bn\b|millones|billones))(?:\s?(?:mil|k)\b)?`, 'gi')

export function maskText(text: string): string
export function maskText(text: string | null): string | null
export function maskText(text: string | null) {
  if (!text) return text
  return text.replace(BEFORE, '••• $1').replace(AFTER, (_m, gap: string, unit: string) => `•••${gap.startsWith('**') ? '**' : ''} ${unit}`)
}

export function maskData(data: InvestmentData): InvestmentData {
  const value = buildPositions(data).open.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  const base = value > 0 ? value : data.operations.reduce((s, o) => s + Math.abs(o.amountEur), 0)
  const f = base > 0 ? FAKE_TOTAL / base : 1
  const n = (x: number | null) => (x == null ? null : x * f)
  return {
    ...data,
    instruments: data.instruments.map((i) => ({ ...i, plan: maskText(i.plan), note: maskText(i.note) })),
    operations: data.operations.map((o) => ({
      ...o,
      quantity: n(o.quantity),
      amountEur: o.amountEur * f,
      feesEur: o.feesEur * f,
      fxCostEur: o.fxCostEur * f,
      taxEur: o.taxEur * f,
      netEur: n(o.netEur),
      realizedPnlEur: n(o.realizedPnlEur),
      note: maskText(o.note),
      source: maskText(o.source),
      benefitInKindEur: n(o.benefitInKindEur),
      benefitTaxEur: n(o.benefitTaxEur),
      taxNote: maskText(o.taxNote),
    })),
    valuations: data.valuations.map((v) => ({ ...v, quantity: n(v.quantity), valueEur: v.valueEur * f, investedEur: n(v.investedEur) })),
    theses: data.theses.map((t) => ({ ...t, thesis: maskText(t.thesis), conditions: t.conditions.map((c) => maskText(c)) })),
    rules: data.rules.map((r) => ({ ...r, rule: maskText(r.rule) })),
    signals: data.signals.map((s) => ({ ...s, title: maskText(s.title), summary: maskText(s.summary), subject: maskText(s.subject), horizon: maskText(s.horizon) })),
    reports: data.reports.map((r) => ({ ...r, title: maskText(r.title), body: maskText(r.body) })),
    topics: data.topics.map((t) => ({ ...t, title: maskText(t.title), note: maskText(t.note), lastUpdate: maskText(t.lastUpdate) })),
    privateEvents: data.privateEvents.map((e) => ({ ...e, shares: n(e.shares), companyValuationEur: null, round: maskText(e.round), note: maskText(e.note) })),
  }
}

/**
 * Serie en base 100: el primer punto es 100 y cada uno dice cuánto se ha ganado desde ahí,
 * sin contar el dinero que entra o sale (misma cuenta que buildPeriods).
 */
export function toIndex<P extends { date: string; value: number }>(points: P[], flowsBetween: (from: string, to: string) => number) {
  const start = points[0]
  return points.map((p) => {
    if (p === start) return { ...p, value: 100, invested: 100 }
    const flows = flowsBetween(start.date, p.date)
    const base = start.value + Math.max(0, flows)
    return { ...p, value: base > 0 ? 100 * (1 + (p.value - start.value - flows) / base) : 100, invested: 100 }
  })
}
