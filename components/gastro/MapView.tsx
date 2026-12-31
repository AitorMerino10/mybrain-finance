'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { KINDS } from '@/lib/gastro/constants'
import { geocode } from '@/lib/gastro/geocode'
import { byCity, byCountry, itemPoint, type MapGroup } from '@/lib/gastro/map'
import { saveItemPoint } from '@/lib/gastro/mutations'
import type { GastroItem } from '@/lib/gastro/types'
import { MapCanvas, type CanvasMarker } from './MapCanvas'
import { DISPLAY, ItemRating, Pill, linkButton } from './ui'

// Direcciones ya buscadas en esta visita, para no preguntar a Google dos veces por la misma
const asked = new Set<string>()

/** Vinos por país y restaurantes por ciudad. `items` ya viene filtrado. */
export function MapView({ kind, items, all, onOpen }: { kind: 'wine' | 'restaurant'; items: GastroItem[]; all: GastroItem[]; onOpen: (id: string) => void }) {
  const [selected, setSelected] = useState<string | null>(null)
  const locating = useMissingPoints(kind, all)
  const { groups, rest } = useMemo(() => (kind === 'wine' ? byCountry(items) : byCity(items)), [kind, items])
  const current = groups.find((group) => group.key === selected) ?? null
  const copy = KINDS[kind]

  const markers = useMemo<CanvasMarker[]>(() => {
    // Dentro de una ciudad se ve cada restaurante
    if (kind === 'restaurant' && current) {
      return current.items.flatMap((item) => {
        const point = itemPoint(item)
        return point ? [{ ...point, id: `item:${item.id}`, title: item.name }] : []
      })
    }
    const circles = groups.flatMap((group) => (group.point ? [{ lat: group.point.lat, lng: group.point.lng, id: group.key, title: `${group.name}: ${group.items.length}`, count: group.items.length, active: group.key === selected }] : []))
    const loose = kind === 'wine' ? [] : rest.flatMap((item) => {
      const point = itemPoint(item)
      return point ? [{ ...point, id: `item:${item.id}`, title: item.name }] : []
    })
    return [...circles, ...loose]
  }, [kind, groups, rest, current, selected])

  const countries = useMemo(() => {
    const map = new Map<string, MapGroup[]>()
    groups.forEach((group) => map.set(group.country ?? '', [...(map.get(group.country ?? '') ?? []), group]))
    const total = (list: MapGroup[]) => list.reduce((sum, group) => sum + group.items.length, 0)
    return Array.from(map.entries()).map(([name, list]) => ({ name, list, total: total(list) })).sort((a, b) => b.total - a.total)
  }, [groups])

  const missing = kind === 'wine' ? [...rest, ...groups.filter((group) => !group.point).flatMap((group) => group.items)] : items.filter((item) => !itemPoint(item))
  const counted = (n: number) => `${n} ${n === 1 ? copy.one : copy.plural.toLowerCase()}`

  return (
    <div className="flex flex-col gap-5">
      <MapCanvas markers={markers} onSelect={(id) => (id.startsWith('item:') ? onOpen(id.slice(5)) : setSelected(id === selected ? null : id))} />
      {locating > 0 && <p role="status" className="text-[15px] text-[#6E5D52]">Colocando restaurantes en el mapa, quedan {locating}.</p>}

      {countries.map(({ name, list, total }) => (
        <div key={name} className="flex flex-col gap-2">
          {kind === 'restaurant' && countries.length > 1 && (
            <h3 className="text-[16px] font-semibold">
              {name || 'Sin país'}, {total}
            </h3>
          )}
          <div className="flex flex-wrap gap-2">
            {list.map((group) => (
              <Pill key={group.key} active={group.key === selected} onClick={() => setSelected(group.key === selected ? null : group.key)}>
                {group.name} {group.items.length}
              </Pill>
            ))}
          </div>
        </div>
      ))}

      {current && (
        <section className="overflow-hidden rounded-xl bg-white ring-1 ring-[#E5DAC5]">
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <h3 className="text-[21px]" style={DISPLAY}>
              {current.name}, {counted(current.items.length)}
            </h3>
            <button type="button" className={linkButton} onClick={() => setSelected(null)}>
              Ver todo
            </button>
          </div>
          <ItemRows items={current.items} onOpen={onOpen} />
        </section>
      )}

      {missing.length > 0 && locating === 0 && (
        <details className="text-[15px]">
          <summary className="min-h-[44px] cursor-pointer py-2.5 font-medium">
            {counted(missing.length)} sin situar en el mapa
          </summary>
          <p className="pb-2 text-[#6E5D52]">{kind === 'wine' ? 'Les falta el país, o su nombre no es el de un país.' : 'Añade la dirección con la ciudad para que salgan.'}</p>
          <div className="overflow-hidden rounded-xl bg-white ring-1 ring-[#E5DAC5]">
            <ItemRows items={missing} onOpen={onOpen} />
          </div>
        </details>
      )}
    </div>
  )
}

function ItemRows({ items, onOpen }: { items: GastroItem[]; onOpen: (id: string) => void }) {
  return (
    <ul className="divide-y divide-[#E5DAC5]">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onOpen(item.id)} className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-[#FBF6EA]">
            <span className="min-w-0">
              <span className="block text-[16px] font-medium">{item.name}</span>
              <span className="block text-[15px] text-[#6E5D52]">{[item.type, item.address].filter(Boolean).join(' · ')}</span>
            </span>
            <ItemRating item={item} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Busca y guarda el punto de los restaurantes con dirección escrita a mano. Devuelve cuántos quedan. */
function useMissingPoints(kind: 'wine' | 'restaurant', all: GastroItem[]) {
  const section = useSectionRefresh()
  const [left, setLeft] = useState(0)
  const busy = useRef(false)
  useEffect(() => {
    if (kind !== 'restaurant' || busy.current) return
    const pending = all.filter((item) => item.kind === 'restaurant' && item.address && item.latitude == null && !asked.has(`${item.id}:${item.address}`))
    if (pending.length === 0) return
    busy.current = true
    setLeft(pending.length)
    ;(async () => {
      let saved = false
      for (const item of pending) {
        try {
          asked.add(`${item.id}:${item.address}`)
          const point = await geocode(`${item.name}, ${item.address}`)
          if (point) {
            await saveItemPoint(item.id, item.address!, point)
            saved = true
          }
        } catch (error) {
          console.error('[gastro] mapa', error)
          break
        }
        setLeft((previous) => previous - 1)
      }
      if (saved) await section.refresh()
    })()
      .catch((error) => console.error('[gastro] mapa', error))
      .finally(() => {
        busy.current = false
        setLeft(0)
      })
  }, [kind, all, section])
  return left
}
