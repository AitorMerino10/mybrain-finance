'use client'

import { useEffect, useRef, useState } from 'react'
import { isGoogleMapsConfigured, loadGoogleMaps } from '@/lib/google-maps'
import type { StoreInput } from '@/lib/fashion/types'
import { inputClass, softButton } from './ui'

type Suggestion = { key: string; main: string; secondary: string; prediction: google.maps.places.PlacePrediction }

/** Añade una tienda buscándola en Google Maps, o a mano si no aparece. */
export function StoreSearch({ brandName, onAdd }: { brandName: string; onAdd: (store: StoreInput) => void }) {
  const [ready, setReady] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Suggestion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [manual, setManual] = useState(!isGoogleMapsConfigured)
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const token = useRef<google.maps.places.AutocompleteSessionToken | null>(null)

  useEffect(() => {
    if (!isGoogleMapsConfigured) return
    let cancelled = false
    loadGoogleMaps()
      .then(() => !cancelled && setReady(true))
      .catch(() => !cancelled && setManual(true))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!ready || query.trim().length < 3) {
      setResults([])
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await google.maps.importLibrary('places')
        token.current ??= new AutocompleteSessionToken()
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query.trim(),
          sessionToken: token.current,
          language: 'es',
          region: 'es',
        })
        if (cancelled) return
        setError(null)
        setResults(
          suggestions
            .map((s) => s.placePrediction)
            .filter((p): p is google.maps.places.PlacePrediction => !!p)
            .map((p) => ({ key: p.placeId, main: p.mainText?.text || p.text.text, secondary: p.secondaryText?.text || '', prediction: p })),
        )
      } catch {
        if (!cancelled) setError('No se ha podido buscar en Google Maps. Escribe la dirección a mano.')
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [ready, query])

  async function pick(s: Suggestion) {
    try {
      const place = s.prediction.toPlace()
      await place.fetchFields({ fields: ['formattedAddress', 'location', 'id', 'addressComponents'] })
      const part = (type: string) => place.addressComponents?.find((c) => c.types.includes(type))
      const town = part('locality') ?? part('postal_town') ?? part('administrative_area_level_2')
      const street = [part('route')?.longText, part('street_number')?.longText].filter(Boolean).join(', ')
      if (!place.location || !town?.longText) throw new Error()
      onAdd({
        id: null,
        address: street || place.formattedAddress || null,
        city: town.longText,
        countryCode: part('country')?.shortText ?? 'ES',
        placeId: place.id,
        latitude: place.location.lat(),
        longitude: place.location.lng(),
        note: null,
      })
      setQuery('')
      setError(null)
    } catch {
      setError('No he podido leer esa dirección. Escríbela a mano.')
      setManual(true)
    } finally {
      token.current = null
      setResults([])
    }
  }

  function addManual() {
    if (!city.trim()) return setError('Falta la ciudad')
    onAdd({ id: null, address: address.trim() || null, city: city.trim(), countryCode: 'ES', placeId: null, latitude: null, longitude: null, note: null })
    setAddress('')
    setCity('')
    setError(null)
  }

  return (
    <div className="flex flex-col gap-2">
      {isGoogleMapsConfigured && (
        <div className="relative">
          <input
            className={inputClass}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={!ready}
            autoComplete="off"
            placeholder={brandName.trim() ? `Ej. ${brandName.trim()} Madrid` : 'Busca la tienda o la calle'}
            aria-label="Buscar tienda en Google Maps"
          />
          {results.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-2xl border border-[#EAD9DC] bg-white">
              {results.map((s) => (
                <li key={s.key}>
                  <button type="button" onClick={() => pick(s)} className="block w-full px-4 py-3 text-left hover:bg-[#FBF0F1]">
                    <span className="block truncate text-[15px]">{s.main}</span>
                    {s.secondary && <span className="block truncate text-[13px] text-[#7A636E]">{s.secondary}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {manual ? (
        <div className="flex flex-col gap-2">
          <input className={inputClass} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Calle y número" aria-label="Calle y número" />
          <div className="flex gap-2">
            <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ciudad" aria-label="Ciudad" />
            <button type="button" className={`${softButton} !h-12 shrink-0`} onClick={addManual}>
              Añadir
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setManual(true)} className="self-start py-2 text-[14px] text-[#96475E] underline underline-offset-4">
          Escribir la dirección a mano
        </button>
      )}
      {error && <p className="text-[14px] text-[#8A2F1C]">{error}</p>}
    </div>
  )
}
