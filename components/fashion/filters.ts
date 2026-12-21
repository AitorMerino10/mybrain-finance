import { normalizeText } from '@/lib/fashion/constants'
import type { FashionBrand, FashionStore, PriceTier } from '@/lib/fashion/types'

/** Dónde tiene que haber tienda: en cualquier sitio, en España o en una ciudad. */
export type PlaceFilter = { kind: 'any' } | { kind: 'spain' } | { kind: 'city'; city: string }

export type Filters = {
  query: string
  categoryIds: string[]
  tiers: PriceTier[]
  /** null = da igual que tenga tienda o no */
  place: PlaceFilter | null
  incomplete: boolean
}

export const NO_FILTERS: Filters = { query: '', categoryIds: [], tiers: [], place: null, incomplete: false }

export const isIncomplete = (b: FashionBrand) => !b.url || b.priceTiers.length === 0 || b.categoryIds.length === 0

/** Filtros del panel que están activos (el buscador, las categorías y la tienda siempre se ven). */
export const panelCount = (f: Filters) => f.tiers.length + Number(f.incomplete)

const hasWords = (query: string, parts: (string | null)[]) => {
  const text = normalizeText(parts.filter(Boolean).join(' '))
  return normalizeText(query).split(' ').every((word) => text.includes(word))
}

function inPlace(s: FashionStore, place: PlaceFilter | null) {
  if (place?.kind === 'spain') return s.countryCode === 'ES'
  if (place?.kind === 'city') return s.city === place.city
  return true
}

/** Tiendas de la marca que cumplen los filtros: si se busca "Sevilla", solo las de Sevilla. */
export function matchingStores(b: FashionBrand, f: Filters) {
  const all = !f.query.trim() || hasWords(f.query, [b.name, b.note])
  return b.stores.filter((s) => inPlace(s, f.place) && (all || hasWords(f.query, [b.name, b.note, s.city, s.address])))
}

/** Dentro de un grupo vale cualquiera de las opciones; entre grupos tienen que cumplirse todos. */
export function brandMatches(b: FashionBrand, f: Filters) {
  if (f.categoryIds.length && !f.categoryIds.some((id) => b.categoryIds.includes(id))) return false
  if (f.tiers.length && !f.tiers.some((t) => b.priceTiers.includes(t))) return false
  if (f.incomplete && !isIncomplete(b)) return false
  if (f.place || (f.query.trim() && !hasWords(f.query, [b.name, b.note]))) return matchingStores(b, f).length > 0
  return true
}

/** Ciudades con tienda entre las marcas que cumplen el resto de filtros, con cuántas marcas hay en cada una (de más a menos). */
export function cityCounts(brands: FashionBrand[], f: Filters) {
  const rest = { ...f, place: null }
  const cities = new Map<string, { city: string; spain: boolean; count: number }>()
  brands
    .filter((b) => brandMatches(b, rest))
    .forEach((b) => {
      const seen = new Set<string>()
      matchingStores(b, rest).forEach((s) => {
        if (seen.has(s.city)) return
        seen.add(s.city)
        const entry = cities.get(s.city) ?? { city: s.city, spain: s.countryCode === 'ES', count: 0 }
        cities.set(s.city, { ...entry, count: entry.count + 1 })
      })
    })
  return Array.from(cities.values()).sort((a, b) => b.count - a.count || a.city.localeCompare(b.city, 'es'))
}
