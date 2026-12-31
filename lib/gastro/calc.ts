import type { GastroEntry, GastroItem, GastroPurchase } from './types'

const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Lo que costó una entrada: los gastos que son enteros suyos; si no hay, el coste a mano o el de la botella. */
export function entryCost(entry: GastroEntry, item: GastroItem): number | null {
  const full = entry.links.filter((link) => link.isFull)
  if (full.length > 0) return round(full.reduce((sum, link) => sum + link.expense.amount, 0))
  if (entry.cost != null) return entry.cost
  return item.purchases.find((purchase) => purchase.id === entry.purchaseId)?.price ?? null
}

export function spending(item: GastroItem): { total: number; average: number; count: number } | null {
  const costs = item.entries.map((entry) => entryCost(entry, item)).filter((cost): cost is number => cost != null)
  if (costs.length === 0) return null
  const total = round(costs.reduce((sum, cost) => sum + cost, 0))
  return { total, average: round(total / costs.length), count: costs.length }
}

/** Media de todas las notas, de todas las veces y personas. */
export function averageRating(item: GastroItem): number | null {
  const ratings = item.entries.flatMap((entry) => entry.opinions.map((opinion) => opinion.rating)).filter((rating): rating is number => rating != null)
  return ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null
}

export const bottlesLeftOf = (item: GastroItem, purchase: GastroPurchase) =>
  purchase.bottles - item.entries.filter((entry) => entry.purchaseId === purchase.id).length

export const bottlesLeft = (item: GastroItem) => item.purchases.reduce((sum, purchase) => sum + Math.max(0, bottlesLeftOf(item, purchase)), 0)

/** Al abrir una botella sale de la compra más antigua que aún tenga. */
export const nextPurchase = (item: GastroItem): GastroPurchase | null => item.purchases.find((purchase) => bottlesLeftOf(item, purchase) > 0) ?? null

/** Valor de lo que queda en casa, contando solo las botellas con precio. */
export const cellarValue = (item: GastroItem) =>
  round(item.purchases.reduce((sum, purchase) => sum + Math.max(0, bottlesLeftOf(item, purchase)) * (purchase.price ?? 0), 0))

export const coverPhoto = (item: GastroItem) => item.photos[0] ?? item.entries.flatMap((entry) => entry.photos)[0] ?? null

export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function parseNumber(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() === '' || !Number.isFinite(value) || value < 0 ? null : round(value)
}

export const euros = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: true }).format(n)

/** '2026-12-28' → '28 dic 2026', sin pasar por la zona horaria. */
export function shortDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function shiftDate(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return date.toISOString().slice(0, 10)
}

/** Solo enlaces web: lo que no empieza por http se completa, y nada de javascript: ni parecidos. */
export function safeUrl(raw: string | null): string | null {
  const text = raw?.trim()
  if (!text) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}
