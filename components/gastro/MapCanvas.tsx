'use client'

// VERSIÓN DE PRUEBA (rama prueba/gastro): las previews no tienen la clave de Google Maps, así que
// aquí se pinta con OpenStreetMap. En la app de verdad es Google Maps (rama claude/seccion-gastro).
import { useEffect, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import type { LayerGroup, Map as LeafletMap } from 'leaflet'
import type { MapPoint } from '@/lib/gastro/map'
import { markerElement } from './marker'

/** `count`: círculo con número; sin él, una chincheta. */
export type CanvasMarker = MapPoint & { id: string; title: string; count?: number; active?: boolean }

export function MapCanvas({ markers, onSelect }: { markers: CanvasMarker[]; onSelect: (id: string) => void }) {
  const divRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<{ L: typeof import('leaflet'); map: LeafletMap; layer: LayerGroup } | null>(null)
  const [ready, setReady] = useState(false)
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect

  useEffect(() => {
    let cancelled = false
    let created: LeafletMap | null = null
    ;(async () => {
      const [L, { feature }, world] = await Promise.all([import('leaflet').then((m) => m.default ?? m), import('topojson-client'), import('world-atlas/countries-50m.json')])
      if (cancelled || !divRef.current) return
      const map = (created = L.map(divRef.current, { center: [40.2, -3.7], zoom: 4, zoomSnap: 0.5 }))
      // Debajo, los países dibujados: se ven aunque no carguen las calles
      const shapes = (world as any).default ?? world
      L.geoJSON(feature(shapes, shapes.objects.countries) as any, { interactive: false, style: { color: '#C9B992', weight: 1, fillColor: '#FBF6EA', fillOpacity: 1 } }).addTo(map)
      map.createPane('calles').style.zIndex = '450'
      map.getPane('calles')!.style.pointerEvents = 'none'
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { pane: 'calles', maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map)
      mapRef.current = { L, map, layer: L.layerGroup().addTo(map) }
      setReady(true)
    })()
    return () => {
      cancelled = true
      created?.remove()
      mapRef.current = null
      setReady(false)
    }
  }, [])

  useEffect(() => {
    const current = mapRef.current
    if (!ready || !current) return
    current.layer.clearLayers()
    markers.forEach((marker) => {
      const el = markerElement(marker)
      const size = marker.count != null ? parseInt(el.style.width) : 32
      const anchor: [number, number] = marker.count != null ? [size / 2, size / 2] : [16, 39]
      current.L.marker([marker.lat, marker.lng], { title: marker.title, zIndexOffset: marker.active ? 100000 : (marker.count ?? 0) * 1000, icon: current.L.divIcon({ html: el, className: '', iconSize: [size, size], iconAnchor: anchor }) })
        .on('click', () => selectRef.current(marker.id))
        .addTo(current.layer)
    })
  }, [markers, ready])

  const frame = markers.map((marker) => `${marker.lat},${marker.lng}`).join('|')
  const near = markers.some((marker) => marker.count == null)
  useEffect(() => {
    const current = mapRef.current
    if (!ready || !current || !frame) return
    const points = frame.split('|').map((point) => point.split(',').map(Number) as [number, number])
    if (new Set(frame.split('|')).size === 1) current.map.setView(points[0], near ? 15 : 5)
    else current.map.fitBounds(points, { padding: [56, 56] })
  }, [frame, near, ready])

  return (
    <div className="relative z-0 overflow-hidden rounded-xl bg-[#DCE5E4] ring-1 ring-[#E5DAC5]">
      <div ref={divRef} className="h-[340px] w-full !bg-[#DCE5E4] sm:h-[460px]" />
    </div>
  )
}
