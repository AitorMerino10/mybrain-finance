'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FASHION_COLORS, normalizeText } from '@/lib/fashion/constants'
import { saveStorePoint } from '@/lib/fashion/mutations'
import type { FashionBrand, FashionData, FashionStore } from '@/lib/fashion/types'
import { isGoogleMapsConfigured, loadGoogleMaps } from '@/lib/google-maps'
import { type Filters } from './filters'
import { DISPLAY, Pill } from './ui'

type Point = { latitude: number; longitude: number }
type Row = { brand: FashionBrand; store: FashionStore; point: Point | null }

const SPAIN = { lat: 40.2, lng: -3.7 }

/** `brands` ya viene filtrado; aquí se pinta cada tienda con el color de la categoría de su marca. */
export function MapTab({
  data,
  brands,
  filters,
  readOnly = false,
  onOpen,
}: {
  data: FashionData
  brands: FashionBrand[]
  filters: Filters
  readOnly?: boolean
  onOpen: (brandId: string) => void
}) {
  const router = useRouter()
  const [city, setCity] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [mapError, setMapError] = useState<string | null>(isGoogleMapsConfigured ? null : 'Falta configurar la clave de Google Maps.')
  // Puntos encontrados en esta visita (los guardados ya vienen en la tienda)
  const [found, setFound] = useState<Record<string, Point>>({})
  const [locating, setLocating] = useState(0)
  const divRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([])
  const startedRef = useRef(false)
  const onOpenRef = useRef(onOpen)
  onOpenRef.current = onOpen

  const rows = useMemo<Row[]>(
    () =>
      brands.flatMap((brand) =>
        brand.stores
          .filter((s) => (!filters.onlySpain || s.countryCode === 'ES') && (!filters.cities.length || filters.cities.includes(s.city)))
          .map((store) => ({
            brand,
            store,
            point: store.latitude != null && store.longitude != null ? { latitude: store.latitude, longitude: store.longitude } : found[store.id] ?? null,
          })),
      ),
    [brands, filters.onlySpain, filters.cities, found],
  )

  const cities = useMemo(() => {
    const map = new Map<string, Row[]>()
    rows.forEach((r) => map.set(r.store.city, [...(map.get(r.store.city) ?? []), r]))
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'es'))
  }, [rows])

  const activeCity = city && cities.some(([c]) => c === city) ? city : null

  useEffect(() => {
    if (!isGoogleMapsConfigured) return
    let cancelled = false
    ;(async () => {
      try {
        await loadGoogleMaps()
        const { Map } = await google.maps.importLibrary('maps')
        await google.maps.importLibrary('marker')
        if (cancelled || !divRef.current) return
        mapRef.current = new Map(divRef.current, {
          center: SPAIN,
          zoom: 5,
          mapId: 'DEMO_MAP_ID',
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy',
        })
        setReady(true)
      } catch (err) {
        if (!cancelled) setMapError(err instanceof Error ? err.message : 'No se ha podido mostrar el mapa')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Direcciones que aún no tienen punto: se buscan una sola vez en Google y se guardan.
  // Si la ropa es de otra persona no se puede guardar: se colocarán cuando ella abra su mapa.
  useEffect(() => {
    if (!ready || readOnly || startedRef.current) return
    const pending = data.brands.flatMap((b) => b.stores).filter((s) => s.address && s.latitude == null && !s.geocoded)
    if (pending.length === 0) return
    startedRef.current = true
    ;(async () => {
      const { Place } = await google.maps.importLibrary('places')
      let left = pending.length
      setLocating(left)
      let saved = false
      for (const store of pending) {
        try {
          const { places } = await Place.searchByText({
            textQuery: `${store.address}, ${store.city}`,
            fields: ['location'],
            region: store.countryCode.toLowerCase(),
            language: 'es',
            maxResultCount: 1,
          })
          const location = places[0]?.location
          const point = location ? { latitude: location.lat(), longitude: location.lng() } : null
          if (point) setFound((v) => ({ ...v, [store.id]: point }))
          await saveStorePoint(store.id, point)
          saved = true
        } catch {
          break // Sin conexión o sin cuota: se reintenta en la próxima visita
        }
        setLocating(--left)
      }
      setLocating(0)
      if (saved) router.refresh()
    })().catch(() => setLocating(0))
  }, [ready, readOnly, data.brands, router])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    let cancelled = false
    ;(async () => {
      const { AdvancedMarkerElement } = await google.maps.importLibrary('marker')
      if (cancelled) return
      markersRef.current.forEach((m) => (m.map = null))
      markersRef.current = []
      rows.forEach(({ brand, store, point }) => {
        if (!point) return
        const category = data.categories.find((c) => brand.categoryIds.includes(c.id))
        const color = FASHION_COLORS[category?.color ?? 'rosa']
        const el = document.createElement('div')
        el.style.cssText = 'position:relative;width:36px;height:44px;cursor:pointer'
        const pin = document.createElement('div')
        pin.style.cssText = `position:absolute;inset:0 0 auto 0;width:36px;height:36px;box-sizing:border-box;background:${color.pin};border:2.5px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 3px 8px rgba(67,48,58,.35)`
        const letter = document.createElement('div')
        letter.textContent = normalizeText(brand.name).charAt(0).toUpperCase()
        letter.style.cssText = `position:absolute;top:0;left:0;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font:700 19px ${DISPLAY};color:${color.fg}`
        el.append(pin, letter)
        const marker = new AdvancedMarkerElement({ map, position: { lat: point.latitude, lng: point.longitude }, content: el, title: `${brand.name} · ${store.address ?? store.city}` })
        marker.addListener('click', () => onOpenRef.current(brand.id))
        markersRef.current.push(marker)
      })
    })()
    return () => {
      cancelled = true
    }
  }, [rows, ready, data.categories])

  // Encuadre: la ciudad elegida o todas las tiendas que se ven
  const frame = rows
    .filter((r) => r.point && (!activeCity || r.store.city === activeCity))
    .map((r) => `${r.point!.latitude},${r.point!.longitude}`)
    .join('|')
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map || !frame) return
    const points = frame.split('|').map((p) => p.split(',').map(Number))
    if (points.length === 1) {
      map.setCenter({ lat: points[0][0], lng: points[0][1] })
      map.setZoom(15)
      return
    }
    const bounds = new google.maps.LatLngBounds()
    points.forEach(([lat, lng]) => bounds.extend({ lat, lng }))
    map.fitBounds(bounds, 48)
  }, [frame, ready])

  const list = activeCity ? cities.filter(([c]) => c === activeCity) : cities

  return (
    <div className="flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-[26px] bg-[#F3E6E8] ring-1 ring-[#EAD9DC]">
        <div ref={divRef} className="h-[380px] w-full sm:h-[500px]" />
        {mapError && <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[15px] text-[#7A636E]">{mapError}</div>}
        {locating > 0 && (
          <div role="status" className="absolute inset-x-4 top-4 rounded-full bg-white/95 px-4 py-2 text-center text-[14px] shadow">
            Colocando tiendas en el mapa, quedan {locating}
          </div>
        )}
      </div>

      {cities.length === 0 ? (
        <p className="py-8 text-center text-[16px] text-[#7A636E]">Ninguna de estas marcas tiene tienda apuntada.</p>
      ) : (
        <>
          {cities.length > 1 && (
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
              <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap" role="group" aria-label="Ir a una ciudad">
                {cities.map(([c, items]) => (
                  <Pill key={c} active={activeCity === c} onClick={() => setCity(activeCity === c ? null : c)}>
                    {c} <span className="opacity-70">{items.length}</span>
                  </Pill>
                ))}
              </div>
            </div>
          )}
          <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map(([c, items]) => (
              <section key={c}>
                <h2 className="mb-2 text-[26px] font-semibold" style={{ fontFamily: DISPLAY }}>
                  {c}
                </h2>
                <ul className="divide-y divide-[#F3E6E8] overflow-hidden rounded-[22px] bg-white ring-1 ring-[#F3E6E8]">
                  {items.map(({ brand, store }) => (
                    <li key={store.id}>
                      <button type="button" onClick={() => onOpen(brand.id)} className="block w-full px-4 py-3 text-left hover:bg-[#FBF0F1]">
                        <span className="block text-[16px]">{brand.name}</span>
                        <span className="block text-[14px] text-[#7A636E]">{store.address ?? 'Dirección por completar'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
