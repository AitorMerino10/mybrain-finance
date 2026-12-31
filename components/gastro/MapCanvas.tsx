'use client'

import { useEffect, useRef, useState } from 'react'
import { isGoogleMapsConfigured, loadGoogleMaps } from '@/lib/google-maps'
import type { MapPoint } from '@/lib/gastro/map'
import { markerElement } from './marker'

/** `count`: círculo con número; sin él, una chincheta. */
export type CanvasMarker = MapPoint & { id: string; title: string; count?: number; active?: boolean }

/** El mapa en sí: pinta las marcas y las encuadra cuando cambian de sitio. */
export function MapCanvas({ markers, onSelect }: { markers: CanvasMarker[]; onSelect: (id: string) => void }) {
  const [error, setError] = useState<string | null>(isGoogleMapsConfigured ? null : 'Falta configurar la clave de Google Maps.')
  const [ready, setReady] = useState(false)
  const divRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const drawnRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([])
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect

  useEffect(() => {
    if (!isGoogleMapsConfigured) return
    let cancelled = false
    ;(async () => {
      await loadGoogleMaps()
      const { Map } = await google.maps.importLibrary('maps')
      await google.maps.importLibrary('marker')
      if (cancelled || !divRef.current) return
      mapRef.current = new Map(divRef.current, {
        center: { lat: 40.2, lng: -3.7 },
        zoom: 4,
        mapId: 'DEMO_MAP_ID',
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: 'greedy',
      })
      setReady(true)
    })().catch((reason) => {
      console.error('[gastro] mapa', reason)
      if (!cancelled) setError('No se ha podido mostrar el mapa.')
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    drawnRef.current.forEach((marker) => (marker.map = null))
    drawnRef.current = markers.map((marker) => {
      const drawn = new google.maps.marker.AdvancedMarkerElement({ map, position: { lat: marker.lat, lng: marker.lng }, content: markerElement(marker), title: marker.title, zIndex: marker.active ? 1000 : marker.count ?? 0 })
      drawn.addListener('click', () => selectRef.current(marker.id))
      return drawn
    })
  }, [markers, ready])

  const frame = markers.map((marker) => `${marker.lat},${marker.lng}`).join('|')
  const near = markers.some((marker) => marker.count == null)
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map || !frame) return
    const points = frame.split('|').map((point) => point.split(',').map(Number))
    if (new Set(frame.split('|')).size === 1) {
      map.setCenter({ lat: points[0][0], lng: points[0][1] })
      map.setZoom(near ? 15 : 5)
      return
    }
    const bounds = new google.maps.LatLngBounds()
    points.forEach(([lat, lng]) => bounds.extend({ lat, lng }))
    map.fitBounds(bounds, 56)
  }, [frame, near, ready])

  return (
    <div className="relative overflow-hidden rounded-xl bg-[#EFE5D0] ring-1 ring-[#E5DAC5]">
      <div ref={divRef} className="h-[340px] w-full sm:h-[460px]" />
      {error && <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[15px] text-[#6E5D52]">{error}</div>}
    </div>
  )
}
