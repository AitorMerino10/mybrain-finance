'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { WatchBrand, WatchData } from '@/lib/watches/types'
import { COUNTRY_BY_CODE } from '@/lib/watches/constants'
import { isGoogleMapsConfigured, loadGoogleMaps } from '@/lib/google-maps'
import { ToggleChip, SERIF } from './ui'
import { FilterPanel, type FilterValues, brandFilterGroups, brandMatches } from './Filters'

type Group = { code: string; name: string; lat: number; lng: number; brands: WatchBrand[] }

export function MapTab({ data, onOpen }: { data: WatchData; onOpen: (brand: WatchBrand) => void }) {
  const [filters, setFilters] = useState<FilterValues>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [mapError, setMapError] = useState<string | null>(isGoogleMapsConfigured ? null : 'Falta configurar la clave de Google Maps.')
  const [mapReady, setMapReady] = useState(false)
  const mapDivRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([])

  const filtered = data.brands.filter((b) => brandMatches(b, filters, data))
  const withoutCountry = filtered.filter((b) => !b.countryCode || !COUNTRY_BY_CODE.has(b.countryCode)).length

  const groups: Group[] = useMemo(() => {
    const map = new Map<string, Group>()
    filtered.forEach((b) => {
      const c = b.countryCode ? COUNTRY_BY_CODE.get(b.countryCode) : null
      if (!c) return
      const g = map.get(c.code) ?? { ...c, brands: [] }
      g.brands.push(b)
      map.set(c.code, g)
    })
    return Array.from(map.values()).sort((a, b) => b.brands.length - a.brands.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, filters])

  useEffect(() => {
    if (!isGoogleMapsConfigured) return
    let cancelled = false
    ;(async () => {
      try {
        await loadGoogleMaps()
        const { Map } = await google.maps.importLibrary('maps')
        await google.maps.importLibrary('marker')
        if (cancelled || !mapDivRef.current) return
        mapRef.current = new Map(mapDivRef.current, {
          center: { lat: 47, lng: 8 },
          zoom: 4,
          mapId: 'DEMO_MAP_ID',
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy',
        })
        setMapReady(true)
      } catch (err) {
        if (!cancelled) setMapError(err instanceof Error ? err.message : 'No se pudo mostrar el mapa')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!mapReady || !map) return
    let cancelled = false
    ;(async () => {
      const { AdvancedMarkerElement } = await google.maps.importLibrary('marker')
      if (cancelled) return
      markersRef.current.forEach((m) => (m.map = null))
      markersRef.current = []
      const bounds = new google.maps.LatLngBounds()
      groups.forEach((g) => {
        const size = Math.round(30 + 9 * Math.sqrt(g.brands.length))
        const active = selected === g.code
        const el = document.createElement('div')
        el.textContent = String(g.brands.length)
        el.title = `${g.name}: ${g.brands.length}`
        el.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 14px 'Space Grotesk',system-ui,sans-serif;cursor:pointer;border:2px solid #183A2B;box-shadow:0 2px 8px rgba(0,0,0,.25);${
          active ? 'background:#183A2B;color:#FBF8F1' : 'background:rgba(251,248,241,.92);color:#1B2A22'
        }`
        const marker = new AdvancedMarkerElement({ map, position: { lat: g.lat, lng: g.lng }, content: el, title: g.name })
        marker.addListener('click', () => setSelected(g.code))
        markersRef.current.push(marker)
        bounds.extend({ lat: g.lat, lng: g.lng })
      })
      if (groups.length > 1 && !selected) map.fitBounds(bounds, 40)
    })()
    return () => {
      cancelled = true
    }
  }, [groups, mapReady, selected])

  const current = groups.find((g) => g.code === selected) ?? null

  return (
    <div className="flex flex-col gap-3">
      <FilterPanel groups={brandFilterGroups(data)} values={filters} onChange={setFilters} shown={filtered.length} total={data.brands.length} />

      <div className="relative overflow-hidden rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#E6DFCC]">
        <div ref={mapDivRef} className="h-[340px] w-full sm:h-[460px]" />
        {mapError && <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#56645A]">{mapError}</div>}
      </div>

      <div className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <ToggleChip key={g.code} active={selected === g.code} onClick={() => setSelected(selected === g.code ? null : g.code)}>
            {g.name} · {g.brands.length}
          </ToggleChip>
        ))}
      </div>

      {current && (
        <div className="rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] p-4">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[24px] font-semibold" style={{ fontFamily: SERIF }}>{current.name}</h2>
            <span className="text-xs text-[#56645A]">
              {current.brands.length} {current.brands.length === 1 ? 'marca' : 'marcas'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {current.brands.map((b) => (
              <button key={b.id} type="button" onClick={() => onOpen(b)} className="h-9 rounded-lg bg-[rgba(24,58,43,0.10)] px-3 text-sm font-medium hover:bg-[rgba(24,58,43,0.18)]">
                {b.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {withoutCountry > 0 && (
        <p className="text-xs text-[#56645A]">
          {withoutCountry} {withoutCountry === 1 ? 'marca sin país' : 'marcas sin país'}: no salen en el mapa.
        </p>
      )}
    </div>
  )
}
