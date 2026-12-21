'use client'

import { useState } from 'react'
import type { WatchData, WatchModel } from '@/lib/watches/types'
import { MOVEMENTS, formatPrice } from '@/lib/watches/constants'
import { tagNames } from '@/lib/watches/tags'
import { Chip, Photo, WebLink, inputClass, SERIF } from './ui'
import { EnhanceAll } from './EnhanceAll'
import { FilterPanel, type FilterValues, modelFilterGroups, modelMatches } from './Filters'

export function ModelsTab({ data, userId, readOnly = false, onOpen }: { data: WatchData; userId: string; readOnly?: boolean; onOpen: (model: WatchModel) => void }) {
  const [filters, setFilters] = useState<FilterValues>({})
  const [query, setQuery] = useState('')
  const brandName = (id: string) => data.brands.find((b) => b.id === id)?.name ?? ''
  const listsOf = (m: WatchModel) => data.lists.filter((l) => l.items.some((i) => i.modelId === m.id))

  const models = data.models.filter((m) => {
    if (query && !`${brandName(m.brandId)} ${m.name} ${m.reference ?? ''} ${m.note ?? ''}`.toLowerCase().includes(query.toLowerCase())) return false
    return modelMatches(m, filters, data)
  })

  return (
    <div className="flex flex-col gap-3">
      <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar modelo o marca" aria-label="Buscar modelo" type="search" />
      <FilterPanel groups={modelFilterGroups(data)} values={filters} onChange={setFilters} shown={models.length} total={data.models.length} />
      {models.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#56645A]">
          {data.models.length === 0 ? (readOnly ? 'Aún no hay modelos.' : 'Aún no tienes modelos. Pulsa Apuntar para añadir el primero.') : 'Ningún modelo coincide.'}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {models.map((m) => {
            const price = formatPrice(m.price)
            const movement = MOVEMENTS.find((x) => x.value === m.movement)?.label
            return (
              <article
                key={m.id}
                onClick={() => onOpen(m)}
                className="flex cursor-pointer flex-col overflow-hidden rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] transition-shadow hover:shadow-md"
              >
                <Photo url={m.photoUrl} alt={`${brandName(m.brandId)} ${m.name}`} height="h-56" />
                <div className="flex flex-col gap-1.5 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-[28px] font-semibold leading-none" style={{ fontFamily: SERIF }}>{brandName(m.brandId)}</span>
                      <button type="button" className="block max-w-full text-left mt-1 text-[15px] leading-snug text-[#56645A]">
                        {m.name}
                      </button>
                    </div>
                    {price && <span className="whitespace-nowrap text-[15px] font-semibold tabular-nums text-[#1B2A22]">{price}</span>}
                  </div>
                  {m.note && <p className="text-[13px] leading-snug text-[#56645A]">{m.note}</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {m.isOwned && <Chip tone="solid">{readOnly ? 'Lo tiene' : 'Lo tengo'}</Chip>}
                    {listsOf(m).map((l) => (
                      <Chip key={l.id} tone="lume">{l.name}</Chip>
                    ))}
                    {movement && <Chip>{movement}</Chip>}
                    {m.diameterMm != null && <Chip tone="olive">{m.diameterMm} mm</Chip>}
                    {tagNames(m.tagIds, data.tags, 'complication').map((c) => (
                      <Chip key={c}>{c}</Chip>
                    ))}
                    {!m.movement && !readOnly && <Chip tone="dashed">Completar</Chip>}
                  </div>
                  <div className="pt-1">
                    <WebLink url={m.url} label="Ver en la web" />
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {!readOnly && <EnhanceAll data={data} userId={userId} />}
    </div>
  )
}
