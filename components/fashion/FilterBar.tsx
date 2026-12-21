'use client'

import { useState } from 'react'
import { PRICE_TIERS } from '@/lib/fashion/constants'
import type { FashionData } from '@/lib/fashion/types'
import { NO_FILTERS, cityCounts, panelCount, type Filters, type PlaceFilter } from './filters'
import { Group, Pill, inputClass } from './ui'

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value])

const placeValue = (p: PlaceFilter | null) => (p === null ? '' : p.kind === 'city' ? `city:${p.city}` : p.kind)
const toPlace = (value: string): PlaceFilter | null =>
  value === '' ? null : value.startsWith('city:') ? { kind: 'city', city: value.slice(5) } : { kind: value === 'spain' ? 'spain' : 'any' }

export function FilterBar({
  data,
  filters,
  onChange,
  shown,
}: {
  data: FashionData
  filters: Filters
  onChange: (f: Filters) => void
  shown: number
}) {
  const [open, setOpen] = useState(false)
  const count = panelCount(filters)
  const cities = cityCounts(data.brands, filters)
  // La ciudad elegida sigue en la lista aunque otro filtro la deje sin marcas
  const chosen = filters.place?.kind === 'city' ? filters.place.city : null
  if (chosen && !cities.some((c) => c.city === chosen)) {
    cities.push({ city: chosen, spain: data.brands.some((b) => b.stores.some((s) => s.city === chosen && s.countryCode === 'ES')), count: 0 })
  }
  const groups = [
    { label: 'Ciudades de España', cities: cities.filter((c) => c.spain) },
    { label: 'Fuera de España', cities: cities.filter((c) => !c.spain) },
  ].filter((g) => g.cities.length > 0)
  const anyActive = count > 0 || filters.place !== null || filters.categoryIds.length > 0 || filters.query.trim() !== ''
  const total = data.brands.length

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          type="search"
          className={inputClass}
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="Buscar marca o ciudad"
          aria-label="Buscar marca o ciudad"
        />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={`inline-flex h-12 shrink-0 items-center gap-2 rounded-lg border px-4 text-[15px] ${
            count ? 'border-[#2B211A] bg-[#2B211A] text-white' : 'border-[#E6DACB] bg-white text-[#2B211A] hover:bg-[#FBF5EC]'
          }`}
        >
          Filtros{count ? ` · ${count}` : ''}
        </button>
      </div>

      <div className="relative sm:max-w-sm">
        <select
          value={placeValue(filters.place)}
          onChange={(e) => onChange({ ...filters, place: toPlace(e.target.value) })}
          aria-label="Tienda física"
          className={`h-12 w-full appearance-none truncate rounded-lg border pl-4 pr-11 text-[16px] outline-none focus:ring-2 focus:ring-[#DE9A5B] ${
            filters.place ? 'border-[#2B211A] bg-[#2B211A] text-white' : 'border-[#E6DACB] bg-white text-[#2B211A]'
          }`}
        >
          <option value="">Con o sin tienda física</option>
          <option value="any">Con tienda física</option>
          <option value="spain">Con tienda en España</option>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.cities.map((c) => (
                <option key={c.city} value={`city:${c.city}`}>
                  {c.city} ({c.count})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <svg
          className={`pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 ${filters.place ? 'text-white' : 'text-[#6F5F50]'}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap" role="group" aria-label="Categorías">
          {data.categories.map((c) => (
            <Pill
              key={c.id}
              active={filters.categoryIds.includes(c.id)}
              onClick={() => onChange({ ...filters, categoryIds: toggle(filters.categoryIds, c.id) })}
            >
              {c.name}
            </Pill>
          ))}
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-5 rounded-xl bg-[#FBF5EC] p-5">
          <Group title="Precio">
            <div className="flex flex-wrap gap-2">
              {PRICE_TIERS.map((t) => (
                <Pill key={t.value} active={filters.tiers.includes(t.value)} onClick={() => onChange({ ...filters, tiers: toggle(filters.tiers, t.value) })}>
                  {t.label}
                </Pill>
              ))}
            </div>
          </Group>
          <Group title="Ficha" hint="Marcas a las que les falta la web, el precio o la categoría.">
            <div className="flex">
              <Pill active={filters.incomplete} onClick={() => onChange({ ...filters, incomplete: !filters.incomplete })}>
                Por completar
              </Pill>
            </div>
          </Group>
        </div>
      )}

      <div className="flex min-h-[28px] items-center justify-between text-[14px] text-[#6F5F50]">
        <span aria-live="polite">{shown === total ? `${total} ${total === 1 ? 'marca' : 'marcas'}` : `${shown} de ${total} marcas`}</span>
        {anyActive && (
          <button type="button" onClick={() => onChange(NO_FILTERS)} className="-my-2 py-2 text-[#A9470F] underline underline-offset-4">
            Quitar filtros
          </button>
        )}
      </div>
    </div>
  )
}
