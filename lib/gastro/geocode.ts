// VERSIÓN DE PRUEBA: sin Google, una dirección nueva se coloca en el centro de su ciudad si es una de estas.
import { plain } from './calc'
import { cityOfAddress, type MapPoint } from './map'

const CITIES: Record<string, [number, number, string]> = {
  madrid: [40.4168, -3.7038, 'España'], barcelona: [41.3874, 2.1686, 'España'], valencia: [39.4699, -0.3763, 'España'], sevilla: [37.3891, -5.9845, 'España'],
  bilbao: [43.263, -2.935, 'España'], 'san sebastian': [43.3183, -1.9812, 'España'], 'donostia-san sebastian': [43.3183, -1.9812, 'España'], donostia: [43.3183, -1.9812, 'España'],
  vitoria: [42.8467, -2.6716, 'España'], pamplona: [42.8125, -1.6458, 'España'], logrono: [42.4627, -2.445, 'España'], santander: [43.4623, -3.81, 'España'],
  malaga: [36.7213, -4.4214, 'España'], granada: [37.1773, -3.5986, 'España'], cadiz: [36.5271, -6.2886, 'España'], cordoba: [37.8882, -4.7794, 'España'],
  zaragoza: [41.6488, -0.8891, 'España'], salamanca: [40.9701, -5.6635, 'España'], valladolid: [41.6523, -4.7245, 'España'], burgos: [42.3439, -3.6969, 'España'],
  oviedo: [43.3619, -5.8494, 'España'], gijon: [43.5322, -5.6611, 'España'], vigo: [42.2406, -8.7207, 'España'], 'a coruna': [43.3623, -8.4115, 'España'],
  alicante: [38.3452, -0.481, 'España'], murcia: [37.9922, -1.1307, 'España'], palma: [39.5696, 2.6502, 'España'], toledo: [39.8628, -4.0273, 'España'],
  lisboa: [38.7223, -9.1393, 'Portugal'], oporto: [41.1579, -8.6291, 'Portugal'], paris: [48.8566, 2.3522, 'Francia'], londres: [51.5072, -0.1276, 'Reino Unido'],
  roma: [41.9028, 12.4964, 'Italia'], milan: [45.4642, 9.19, 'Italia'], 'nueva york': [40.7128, -74.006, 'EE. UU.'],
}

export async function geocode(query: string): Promise<(MapPoint & { country: string | null }) | null> {
  const city = CITIES[plain(cityOfAddress(query) ?? '')]
  return city ? { lat: city[0], lng: city[1], country: city[2] } : null
}
