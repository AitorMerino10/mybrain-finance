export type WatchCountry = { code: string; name: string; lat: number; lng: number }

// Centro aproximado de cada país, para pintar las marcas en el mapa.
export const WATCH_COUNTRIES: WatchCountry[] = [
  { code: 'CH', name: 'Suiza', lat: 46.8, lng: 8.2 },
  { code: 'DE', name: 'Alemania', lat: 51.1, lng: 10.4 },
  { code: 'FR', name: 'Francia', lat: 46.6, lng: 2.4 },
  { code: 'GB', name: 'Reino Unido', lat: 53.0, lng: -1.5 },
  { code: 'IT', name: 'Italia', lat: 42.8, lng: 12.5 },
  { code: 'ES', name: 'España', lat: 40.2, lng: -3.7 },
  { code: 'PT', name: 'Portugal', lat: 39.6, lng: -8.0 },
  { code: 'NL', name: 'Países Bajos', lat: 52.2, lng: 5.5 },
  { code: 'BE', name: 'Bélgica', lat: 50.6, lng: 4.6 },
  { code: 'AT', name: 'Austria', lat: 47.6, lng: 14.1 },
  { code: 'DK', name: 'Dinamarca', lat: 56.0, lng: 9.5 },
  { code: 'SE', name: 'Suecia', lat: 62.0, lng: 15.0 },
  { code: 'NO', name: 'Noruega', lat: 61.0, lng: 9.0 },
  { code: 'FI', name: 'Finlandia', lat: 62.5, lng: 26.0 },
  { code: 'PL', name: 'Polonia', lat: 52.1, lng: 19.4 },
  { code: 'CZ', name: 'Chequia', lat: 49.8, lng: 15.5 },
  { code: 'RU', name: 'Rusia', lat: 56.0, lng: 38.0 },
  { code: 'UA', name: 'Ucrania', lat: 49.0, lng: 31.4 },
  { code: 'JP', name: 'Japón', lat: 36.2, lng: 138.3 },
  { code: 'CN', name: 'China', lat: 34.0, lng: 108.0 },
  { code: 'HK', name: 'Hong Kong', lat: 22.3, lng: 114.2 },
  { code: 'TW', name: 'Taiwán', lat: 23.7, lng: 121.0 },
  { code: 'KR', name: 'Corea del Sur', lat: 36.5, lng: 127.9 },
  { code: 'SG', name: 'Singapur', lat: 1.35, lng: 103.8 },
  { code: 'MY', name: 'Malasia', lat: 4.2, lng: 101.9 },
  { code: 'TH', name: 'Tailandia', lat: 15.8, lng: 101.0 },
  { code: 'ID', name: 'Indonesia', lat: -2.5, lng: 118.0 },
  { code: 'IN', name: 'India', lat: 21.0, lng: 78.0 },
  { code: 'AU', name: 'Australia', lat: -25.3, lng: 133.8 },
  { code: 'NZ', name: 'Nueva Zelanda', lat: -41.0, lng: 174.0 },
  { code: 'US', name: 'EE. UU.', lat: 39.5, lng: -98.4 },
  { code: 'CA', name: 'Canadá', lat: 56.1, lng: -106.3 },
  { code: 'MX', name: 'México', lat: 23.6, lng: -102.6 },
  { code: 'BR', name: 'Brasil', lat: -14.2, lng: -51.9 },
  { code: 'AR', name: 'Argentina', lat: -38.4, lng: -63.6 },
]

export const COUNTRY_BY_CODE = new Map(WATCH_COUNTRIES.map((c) => [c.code, c]))

export function countryName(code: string | null | undefined) {
  if (!code) return null
  return COUNTRY_BY_CODE.get(code)?.name ?? code
}

export const BRAND_TYPES = [
  { value: 'classic', label: 'Clásica' },
  { value: 'microbrand', label: 'Microbrand' },
] as const

export const PRICE_TIERS = [
  { value: 'lt500', label: '< 500 €', min: 0, max: 500 },
  { value: '500_1500', label: '500–1.500 €', min: 500, max: 1500 },
  { value: '1500_5000', label: '1.500–5.000 €', min: 1500, max: 5000 },
  { value: '5000_15000', label: '5.000–15.000 €', min: 5000, max: 15000 },
  { value: 'gt15000', label: '> 15.000 €', min: 15000, max: Infinity },
] as const

export const MOVEMENTS = [
  { value: 'automatic', label: 'Automático' },
  { value: 'manual', label: 'Manual' },
  { value: 'quartz', label: 'Cuarzo' },
  { value: 'solar', label: 'Solar' },
  { value: 'mechaquartz', label: 'Mecacuarzo' },
] as const

export const MECHANICAL = new Set(['automatic', 'manual'])

export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY'] as const

// Cambio aproximado a euros, solo para calcular el tramo de precio.
const APPROX_EUR: Record<string, number> = { EUR: 1, USD: 0.86, GBP: 1.15, CHF: 1.07, JPY: 0.0057 }

export function priceInEur(price: number | null, currency: string) {
  if (price == null) return null
  const rate = APPROX_EUR[currency]
  return rate ? price * rate : null
}

export function tierForPrice(price: number | null, currency: string) {
  const eur = priceInEur(price, currency)
  if (eur == null) return null
  return PRICE_TIERS.find((t) => eur >= t.min && eur < t.max)?.value ?? null
}

export function tierLabel(value: string | null | undefined) {
  return PRICE_TIERS.find((t) => t.value === value)?.label ?? null
}

export const DEFAULT_STYLES = ['Campo', 'Aviador', 'Buceo', 'Vestir', 'Deportivo', 'Crono', 'Viaje/GMT', 'Vintage', 'Diseño original']
export const DEFAULT_COMPLICATIONS = ['Crono', 'GMT', 'Fecha', 'Calendario', 'Alarma', 'Hora mundial']

export const RESOURCE_KINDS = [
  { value: 'book', label: 'Libro' },
  { value: 'channel', label: 'Canal o vídeo' },
  { value: 'shop', label: 'Tienda' },
  { value: 'community', label: 'Comunidad' },
  { value: 'other', label: 'Otro' },
] as const

export function formatPrice(price: number | null, currency: string) {
  if (price == null) return null
  try {
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency, maximumFractionDigits: 0 }).format(price)
  } catch {
    return `${price} ${currency}`
  }
}

export const WATCH_PHOTO_BUCKET = 'watch-photos'
