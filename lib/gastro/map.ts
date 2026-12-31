import { WATCH_COUNTRIES } from '@/lib/watches/constants'
import { plain } from './calc'
import type { GastroItem } from './types'

export type MapPoint = { lat: number; lng: number }
export type MapGroup = { key: string; name: string; country: string | null; point: MapPoint | null; items: GastroItem[] }

type Country = MapPoint & { name: string }

// Los de Watches y los que hacen vino y allí no están
const COUNTRIES: Country[] = [
  ...WATCH_COUNTRIES,
  { name: 'Chile', lat: -33.5, lng: -70.8 },
  { name: 'Uruguay', lat: -32.8, lng: -56.0 },
  { name: 'Perú', lat: -9.2, lng: -75.0 },
  { name: 'Bolivia', lat: -16.7, lng: -64.7 },
  { name: 'Colombia', lat: 4.1, lng: -73.0 },
  { name: 'Cuba', lat: 21.6, lng: -78.9 },
  { name: 'República Dominicana', lat: 18.9, lng: -70.5 },
  { name: 'Costa Rica', lat: 9.9, lng: -84.1 },
  { name: 'Sudáfrica', lat: -32.5, lng: 21.0 },
  { name: 'Marruecos', lat: 32.0, lng: -6.4 },
  { name: 'Túnez', lat: 34.6, lng: 9.6 },
  { name: 'Egipto', lat: 26.8, lng: 30.0 },
  { name: 'Grecia', lat: 39.0, lng: 22.6 },
  { name: 'Hungría', lat: 47.1, lng: 19.4 },
  { name: 'Eslovenia', lat: 46.1, lng: 14.8 },
  { name: 'Eslovaquia', lat: 48.7, lng: 19.6 },
  { name: 'Croacia', lat: 45.2, lng: 15.6 },
  { name: 'Serbia', lat: 44.1, lng: 20.8 },
  { name: 'Montenegro', lat: 42.8, lng: 19.2 },
  { name: 'Macedonia del Norte', lat: 41.6, lng: 21.7 },
  { name: 'Albania', lat: 41.1, lng: 20.0 },
  { name: 'Rumanía', lat: 45.8, lng: 24.9 },
  { name: 'Bulgaria', lat: 42.7, lng: 25.4 },
  { name: 'Moldavia', lat: 47.2, lng: 28.5 },
  { name: 'Georgia', lat: 42.1, lng: 43.6 },
  { name: 'Armenia', lat: 40.2, lng: 44.8 },
  { name: 'Turquía', lat: 39.0, lng: 35.0 },
  { name: 'Líbano', lat: 33.9, lng: 35.8 },
  { name: 'Israel', lat: 31.4, lng: 35.0 },
  { name: 'Chipre', lat: 35.0, lng: 33.2 },
  { name: 'Malta', lat: 35.9, lng: 14.4 },
  { name: 'Luxemburgo', lat: 49.7, lng: 6.1 },
  { name: 'Andorra', lat: 42.5, lng: 1.6 },
  { name: 'Irlanda', lat: 53.2, lng: -8.1 },
  { name: 'Islandia', lat: 64.9, lng: -18.6 },
  { name: 'Emiratos Árabes Unidos', lat: 24.2, lng: 54.3 },
  { name: 'Vietnam', lat: 16.0, lng: 107.8 },
]
const ALIASES: Record<string, string> = {
  'estados unidos': 'EE. UU.',
  eeuu: 'EE. UU.',
  'ee.uu.': 'EE. UU.',
  usa: 'EE. UU.',
  inglaterra: 'Reino Unido',
  escocia: 'Reino Unido',
  holanda: 'Países Bajos',
  'republica checa': 'Chequia',
  spain: 'España',
  france: 'Francia',
  italy: 'Italia',
  germany: 'Alemania',
}
const BY_NAME = new Map(COUNTRIES.map((country) => [plain(country.name), country]))
Object.keys(ALIASES).forEach((alias) => BY_NAME.set(alias, BY_NAME.get(plain(ALIASES[alias]))!))

export const findCountry = (name: string | null) => (name ? BY_NAME.get(plain(name)) ?? null : null)

const parts = (address: string | null) => (address ?? '').split(',').map((part) => part.trim()).filter(Boolean)

/** País con el que acaba una dirección: «Calle Mayor 12, 28013 Madrid, España» → España */
export const countryOfAddress = (address: string | null): string | null => {
  const all = parts(address)
  return all.length > 1 ? findCountry(all[all.length - 1])?.name ?? null : null
}

/** Ciudad de una dirección. La del código postal manda: lo que va detrás suele ser la provincia. */
export function cityOfAddress(address: string | null): string | null {
  const all = parts(address)
  if (all.length > 1 && findCountry(all[all.length - 1])) all.pop()
  if (all.length < 2) return null
  const withCode = all.slice(1).map((part) => part.match(/^\d{4,5}(?:-\d{3,4})?\s+(\D+)$/)?.[1]).find(Boolean)
  if (withCode) return withCode.trim()
  // «New York, NY 10012», «London W1D 3QF»
  const last = all[all.length - 1].replace(/\s+(?:\d{4,5}(?:-\d{3,4})?|\d{3}-\d{4}|[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2})$/, '')
  if (/^[A-Z]{2}$/.test(last) && all.length > 2) return all[all.length - 2]
  return /[^\d\s.-]/.test(last) ? last : null
}

const middle = (points: MapPoint[]): MapPoint | null =>
  points.length === 0 ? null : { lat: points.reduce((sum, p) => sum + p.lat, 0) / points.length, lng: points.reduce((sum, p) => sum + p.lng, 0) / points.length }

export const itemPoint = (item: GastroItem): MapPoint | null => (item.latitude != null && item.longitude != null ? { lat: item.latitude, lng: item.longitude } : null)

function group(items: GastroItem[], describe: (item: GastroItem) => { name: string; country: string | null } | null, locate: (items: GastroItem[], name: string) => MapPoint | null) {
  const groups = new Map<string, MapGroup>()
  const rest: GastroItem[] = []
  items.forEach((item) => {
    const zone = describe(item)
    if (!zone) return void rest.push(item)
    const key = plain(zone.name)
    const found = groups.get(key)
    if (found) {
      found.items.push(item)
      found.country ??= zone.country
    } else groups.set(key, { key, ...zone, point: null, items: [item] })
  })
  const list = Array.from(groups.values())
  list.forEach((zone) => (zone.point = locate(zone.items, zone.name)))
  list.sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name, 'es'))
  return { groups: list, rest }
}

/** Vinos por país. `rest`: los que no tienen país. */
export const byCountry = (items: GastroItem[]) =>
  group(
    items,
    (item) => (item.country ? { name: findCountry(item.country)?.name ?? item.country, country: null } : null),
    (_, name) => findCountry(name),
  )

/** Restaurantes por ciudad. `rest`: los que no tienen ciudad en la dirección. */
export const byCity = (items: GastroItem[]) =>
  group(
    items,
    (item) => {
      const name = cityOfAddress(item.address)
      return name ? { name, country: item.country ?? countryOfAddress(item.address) } : null
    },
    (zone) => middle(zone.map(itemPoint).filter((point): point is MapPoint => point !== null)),
  )
