import { normalizeText } from '@/lib/fashion/constants'
import type { FashionBrand, PriceTier } from '@/lib/fashion/types'

export type Filters = {
  query: string
  categoryIds: string[]
  tiers: PriceTier[]
  onlySpain: boolean
  cities: string[]
  incomplete: boolean
}

export const NO_FILTERS: Filters = { query: '', categoryIds: [], tiers: [], onlySpain: false, cities: [], incomplete: false }

export const isIncomplete = (b: FashionBrand) => !b.url || b.priceTiers.length === 0 || b.categoryIds.length === 0

/** Filtros del panel que están activos (sin contar el buscador ni las categorías, que siempre se ven). */
export const panelCount = (f: Filters) => f.tiers.length + f.cities.length + Number(f.onlySpain) + Number(f.incomplete)

/** Dentro de un grupo vale cualquiera de las opciones; entre grupos tienen que cumplirse todos. */
export function brandMatches(b: FashionBrand, f: Filters) {
  if (f.query.trim()) {
    const text = normalizeText([b.name, b.note, ...b.stores.flatMap((s) => [s.city, s.address])].filter(Boolean).join(' '))
    if (!normalizeText(f.query).split(' ').every((word) => text.includes(word))) return false
  }
  if (f.categoryIds.length && !f.categoryIds.some((id) => b.categoryIds.includes(id))) return false
  if (f.tiers.length && !f.tiers.some((t) => b.priceTiers.includes(t))) return false
  if (f.onlySpain && !b.stores.some((s) => s.countryCode === 'ES')) return false
  if (f.cities.length && !b.stores.some((s) => f.cities.includes(s.city))) return false
  if (f.incomplete && !isIncomplete(b)) return false
  return true
}

/** Ciudades con tienda, con cuántas marcas hay en cada una (de más a menos). */
export function cityCounts(brands: FashionBrand[]) {
  const counts = new Map<string, number>()
  brands.forEach((b) => new Set(b.stores.map((s) => s.city)).forEach((city) => counts.set(city, (counts.get(city) ?? 0) + 1)))
  return Array.from(counts.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city, 'es'))
}
