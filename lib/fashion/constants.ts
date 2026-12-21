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

/**
 * Tonos de las categorías: fondo suave, texto oscuro del mismo tono y color del pin.
 * Las claves son las que guarda la base de datos; no describen el color (van de amarillo a teja).
 */
export const FASHION_COLORS: Record<FashionColor, { label: string; bg: string; fg: string; pin: string }> = {
  rosa: { label: 'Naranja', bg: '#FBE0C4', fg: '#7F3A08', pin: '#F0A05A' },
  lavanda: { label: 'Teja', bg: '#F4D3C3', fg: '#782F17', pin: '#D67C58' },
  salvia: { label: 'Oliva', bg: '#E8E8C8', fg: '#474A16', pin: '#B3B566' },
  mantequilla: { label: 'Amarillo', bg: '#FBECB5', fg: '#604900', pin: '#F0C94F' },
  cielo: { label: 'Arena', bg: '#ECE3D3', fg: '#53432C', pin: '#C4AC86' },
  melocoton: { label: 'Albaricoque', bg: '#FDE6CF', fg: '#83420F', pin: '#F7BE8C' },
  menta: { label: 'Mostaza', bg: '#F1E0AE', fg: '#594206', pin: '#D3A936' },
  malva: { label: 'Tostado', bg: '#E6D2C0', fg: '#5B361B', pin: '#A97850' },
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
