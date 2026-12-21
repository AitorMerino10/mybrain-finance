import type { PriceTier } from './types'

export const PRICE_TIERS: { value: PriceTier; label: string }[] = [
  { value: 'bajo', label: 'Bajo' },
  { value: 'medio', label: 'Medio' },
  { value: 'alto', label: 'Alto' },
]

/** Normalmente un solo valor; algunas marcas antiguas tienen dos ("Bajo / Medio"). */
export function priceLabel(tiers: PriceTier[]) {
  return PRICE_TIERS.filter((t) => tiers.includes(t.value))
    .map((t) => t.label)
    .join(' / ')
}

export function toPriceTiers(value: unknown): PriceTier[] {
  if (!Array.isArray(value)) return []
  return PRICE_TIERS.map((t) => t.value).filter((t) => value.includes(t))
}

export const DEFAULT_CATEGORIES: { name: string; hint: string }[] = [
  { name: 'Ropa de invitada', hint: 'Bodas, bautizos y fiestas' },
  { name: 'Atelier', hint: 'Solo si te lo hacen a medida' },
  { name: 'Accesorios', hint: 'Bolsos, joyas y tocados' },
  { name: 'Calzado', hint: 'Zapatos, botas y sandalias' },
  { name: 'Ropa diaria', hint: 'Para el día a día' },
]

/** Usos de la IA por persona en 24 horas. */
export const SUGGEST_DAILY_LIMIT = 5
export const PARSE_DAILY_LIMIT = 40

/** Sin tildes, mayúsculas ni signos: para comparar nombres y buscar. */
export function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export const nameKey = (value: string) => normalizeText(value).replace(/ /g, '')

/** Deja solo enlaces http(s); añade https:// si falta. */
export function cleanUrl(value: string | null | undefined): string | null {
  const raw = (value ?? '').trim()
  if (!raw) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') ? url.toString() : null
  } catch {
    return null
  }
}

export function countryLabel(code: string) {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}
