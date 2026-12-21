'use client'

import { useState } from 'react'
import { PRICE_TIERS } from '@/lib/fashion/constants'
import type { FashionData } from '@/lib/fashion/types'
import { NO_FILTERS, cityCounts, panelCount, type Filters } from './filters'
import { Group, Pill, inputClass } from './ui'

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value])

export function FilterBar({
  data,
  filters,
  onChange,
  shown,
  onEditCategories,
}: {
  data: FashionData
  filters: Filters
  onChange: (f: Filters) => void
  shown: number
  /** Sin él (al ver la ropa de otra persona) no se pueden editar. */
  onEditCategories?: () => void
}) {
  const [open, setOpen] = useState(false)
  const count = panelCount(filters)
  const cities = cityCounts(data.brands)
  const anyActive = count > 0 || filters.categoryIds.length > 0 || filters.query.trim() !== ''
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
          className={`inline-flex h-12 shrink-0 items-center gap-2 rounded-full border px-5 text-[15px] ${
            count ? 'border-[#96475E] bg-[#96475E] text-white' : 'border-[#EAD9DC] bg-white text-[#43303A] hover:bg-[#FBF0F1]'
          }`}
        >
          Filtros{count ? ` · ${count}` : ''}
        </button>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap" role="group" aria-label="Categorías">
          {data.categories.map((c) => (
            <Pill
              key={c.id}
              color={c.color}
              active={filters.categoryIds.includes(c.id)}
              onClick={() => onChange({ ...filters, categoryIds: toggle(filters.categoryIds, c.id) })}
            >
              {c.name}
            </Pill>
          ))}
          {onEditCategories && (
            <button type="button" onClick={onEditCategories} className="h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-[15px] text-[#96475E] underline decoration-[#EFB2BF] underline-offset-4">
              Editar categorías
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-5 rounded-[26px] bg-[#FBF0F1] p-5">
          <Group title="Precio">
            <div className="flex flex-wrap gap-2">
              {PRICE_TIERS.map((t) => (
                <Pill key={t.value} active={filters.tiers.includes(t.value)} onClick={() => onChange({ ...filters, tiers: toggle(filters.tiers, t.value) })}>
                  {t.label}
                </Pill>
              ))}
            </div>
          </Group>
          <Group title="Tienda física">
            <div className="flex flex-wrap gap-2">
              <Pill active={filters.onlySpain} onClick={() => onChange({ ...filters, onlySpain: !filters.onlySpain })}>
                Con tienda en España
              </Pill>
            </div>
          </Group>
          {cities.length > 0 && (
            <Group title="Ciudad">
              <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto">
                {cities.map(({ city, count: n }) => (
                  <Pill key={city} active={filters.cities.includes(city)} onClick={() => onChange({ ...filters, cities: toggle(filters.cities, city) })}>
                    {city} <span className="opacity-70">{n}</span>
                  </Pill>
                ))}
              </div>
            </Group>
          )}
          <Group title="Ficha" hint="Marcas a las que les falta la web, el precio o la categoría.">
            <div className="flex">
              <Pill active={filters.incomplete} onClick={() => onChange({ ...filters, incomplete: !filters.incomplete })}>
                Por completar
              </Pill>
            </div>
          </Group>
        </div>
      )}

      <div className="flex min-h-[28px] items-center justify-between text-[14px] text-[#7A636E]">
        <span aria-live="polite">{shown === total ? `${total} ${total === 1 ? 'marca' : 'marcas'}` : `${shown} de ${total} marcas`}</span>
        {anyActive && (
          <button type="button" onClick={() => onChange(NO_FILTERS)} className="-my-2 py-2 text-[#96475E] underline underline-offset-4">
            Quitar filtros
          </button>
        )}
      </div>
    </div>
  )
}
