import type { FashionColor, PriceTier } from './types'

export const PRICE_TIERS: { value: PriceTier; label: string }[] = [
  { value: 'bajo', label: 'Bajo' },
  { value: 'medio', label: 'Medio' },
  { value: 'alto', label: 'Alto' },
]

/** "Medio" o "Bajo / Medio", siempre de menos a más. */
export function priceLabel(tiers: PriceTier[]) {
  return PRICE_TIERS.filter((t) => tiers.includes(t.value))
    .map((t) => t.label)
    .join(' / ')
}

export function toPriceTiers(value: unknown): PriceTier[] {
  if (!Array.isArray(value)) return []
  return PRICE_TIERS.map((t) => t.value).filter((t) => value.includes(t))
}

/** Tonos pastel de las categorías: fondo suave, texto oscuro del mismo tono y color del pin. */
export const FASHION_COLORS: Record<FashionColor, { label: string; bg: string; fg: string; pin: string }> = {
  rosa: { label: 'Rosa', bg: '#F9DEE3', fg: '#7D3046', pin: '#EFB2BF' },
  lavanda: { label: 'Lavanda', bg: '#E6E0F4', fg: '#4E3F7C', pin: '#C3B5E6' },
  salvia: { label: 'Salvia', bg: '#DFE9DA', fg: '#3C5A36', pin: '#B2CDA6' },
  mantequilla: { label: 'Mantequilla', bg: '#FAEEC9', fg: '#6B5112', pin: '#EFD58A' },
  cielo: { label: 'Cielo', bg: '#DBE9F3', fg: '#2F5470', pin: '#A9CBE2' },
  melocoton: { label: 'Melocotón', bg: '#FCE2D2', fg: '#7F4120', pin: '#F4B896' },
  menta: { label: 'Menta', bg: '#D8EEE6', fg: '#26594A', pin: '#A3D5C3' },
  malva: { label: 'Malva', bg: '#F1DCEE', fg: '#6E3468', pin: '#DDAFD7' },
}

export const FASHION_COLOR_KEYS = Object.keys(FASHION_COLORS) as FashionColor[]

export function toFashionColor(value: unknown): FashionColor {
  return FASHION_COLOR_KEYS.includes(value as FashionColor) ? (value as FashionColor) : 'rosa'
}

export const DEFAULT_CATEGORIES: { name: string; color: FashionColor; hint: string }[] = [
  { name: 'Ropa de invitada', color: 'rosa', hint: 'Bodas, bautizos y fiestas' },
  { name: 'Atelier', color: 'lavanda', hint: 'Solo si te lo hacen a medida' },
  { name: 'Accesorios', color: 'mantequilla', hint: 'Bolsos, joyas y tocados' },
  { name: 'Calzado', color: 'cielo', hint: 'Zapatos, botas y sandalias' },
  { name: 'Ropa diaria', color: 'salvia', hint: 'Para el día a día' },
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
