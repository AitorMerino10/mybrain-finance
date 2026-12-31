import { loadGoogleMaps } from '@/lib/google-maps'
import { countryOfAddress, type MapPoint } from './map'

/** Busca en Google el punto de una dirección escrita a mano. null si no la encuentra. */
export async function geocode(query: string): Promise<(MapPoint & { country: string | null }) | null> {
  await loadGoogleMaps()
  const { Place } = await google.maps.importLibrary('places')
  const { places } = await Place.searchByText({ textQuery: query, fields: ['location', 'formattedAddress'], language: 'es', maxResultCount: 1 })
  const location = places[0]?.location
  return location ? { lat: location.lat(), lng: location.lng(), country: countryOfAddress(places[0].formattedAddress ?? null) } : null
}
