'use client'

import { useState } from 'react'
import type { WatchBrand, WatchData } from '@/lib/watches/types'
import { countryName, formatPrice } from '@/lib/watches/constants'
import { tagNames } from '@/lib/watches/tags'
import { Chip, WebLink, inputClass, SERIF } from './ui'
import { FilterPanel, type FilterValues, brandFilterGroups, brandMatches } from './Filters'

export function BrandsTab({ data, readOnly = false, onOpen }: { data: WatchData; readOnly?: boolean; onOpen: (brand: WatchBrand) => void }) {
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<FilterValues>({})

  const brands = data.brands.filter((b) => {
    if (query) {
      const hay = `${b.name} ${countryName(b.countryCode) ?? ''} ${b.note ?? ''}`.toLowerCase()
      if (!hay.includes(query.toLowerCase())) return false
    }
    return brandMatches(b, filters, data)
  })

  return (
    <div className="flex flex-col gap-3">
      <input
        className={inputClass}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar marca, país o frase"
        aria-label="Buscar marca"
        type="search"
      />
      <FilterPanel groups={brandFilterGroups(data)} values={filters} onChange={setFilters} shown={brands.length} total={data.brands.length} />

      {brands.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#56645A]">
          {data.brands.length === 0 ? (readOnly ? 'Aún no hay marcas.' : 'Aún no tienes marcas. Pulsa Apuntar para añadir la primera.') : 'Ninguna marca coincide.'}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {brands.map((b) => {
            const modelCount = data.models.filter((m) => m.brandId === b.id).length
            const incomplete = !b.countryCode || !b.type || b.minPrice == null
            return (
              <article
                key={b.id}
                className="flex cursor-pointer flex-col overflow-hidden rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] transition-shadow hover:shadow-md"
                onClick={() => onOpen(b)}
              >
                <div className="flex flex-col gap-1.5 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" className="block max-w-full truncate text-left text-[26px] font-semibold leading-tight" style={{ fontFamily: SERIF }}>
                        {b.name}
                      </button>
                      <span className="text-[11px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                        {countryName(b.countryCode) ?? 'Sin país'}
                        {modelCount > 0 ? ` · ${modelCount} ${modelCount === 1 ? 'modelo' : 'modelos'}` : ''}
                      </span>
                    </div>
                    <WebLink url={b.url} />
                  </div>
                  {b.note && <p className="text-[13px] leading-snug text-[#56645A]">{b.note}</p>}
                  <div className="mt-0.5 flex flex-wrap gap-1.5">
                    {b.type && <Chip tone={b.type === 'classic' ? 'olive' : 'lume'}>{b.type === 'classic' ? 'Clásica' : 'Microbrand'}</Chip>}
                    {b.minPrice != null && <Chip>Desde {formatPrice(b.minPrice)}</Chip>}
                    {tagNames(b.tagIds, data.tags, 'style').map((s) => (
                      <Chip key={s}>{s}</Chip>
                    ))}
                    {incomplete && !readOnly && <Chip tone="dashed">Completar</Chip>}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
