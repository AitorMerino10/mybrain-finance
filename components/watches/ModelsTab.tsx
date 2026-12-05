'use client'

import { useState } from 'react'
import type { WatchData, WatchModel } from '@/lib/watches/types'
import { MECHANICAL, MOVEMENTS, formatPrice } from '@/lib/watches/constants'
import { tagNames } from '@/lib/watches/tags'
import { Chip, Photo, ToggleChip, WebLink, inputClass } from './ui'

type Filter = 'all' | 'owned' | 'hz4' | string

export function ModelsTab({ data, onOpen }: { data: WatchData; onOpen: (model: WatchModel) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const brandName = (id: string) => data.brands.find((b) => b.id === id)?.name ?? ''
  const listsOf = (m: WatchModel) => data.lists.filter((l) => l.items.some((i) => i.modelId === m.id))

  const models = data.models.filter((m) => {
    if (filter === 'owned' && !m.isOwned) return false
    if (filter === 'hz4' && !(m.frequencyHz != null && m.frequencyHz >= 4 && m.movement && MECHANICAL.has(m.movement))) return false
    if (filter.startsWith('list:') && !listsOf(m).some((l) => `list:${l.id}` === filter)) return false
    if (query && !`${brandName(m.brandId)} ${m.name} ${m.reference ?? ''}`.toLowerCase().includes(query.toLowerCase())) return false
    return true
  })

  return (
    <div className="flex flex-col gap-3">
      <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar modelo o marca" aria-label="Buscar modelo" type="search" />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <ToggleChip active={filter === 'all'} onClick={() => setFilter('all')}>Todos</ToggleChip>
        <ToggleChip active={filter === 'owned'} onClick={() => setFilter('owned')}>Lo tengo</ToggleChip>
        <ToggleChip active={filter === 'hz4'} onClick={() => setFilter('hz4')}>4 Hz o más</ToggleChip>
        {data.lists.map((l) => (
          <ToggleChip key={l.id} active={filter === `list:${l.id}`} onClick={() => setFilter(`list:${l.id}`)}>
            {l.name}
          </ToggleChip>
        ))}
      </div>
      {models.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#555B4A]">
          {data.models.length === 0 ? 'Aún no tienes modelos. Pulsa Apuntar para añadir el primero.' : 'Ningún modelo coincide.'}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {models.map((m) => {
            const price = formatPrice(m.price, m.currency)
            const movement = MOVEMENTS.find((x) => x.value === m.movement)?.label
            return (
              <article
                key={m.id}
                onClick={() => onOpen(m)}
                className="flex cursor-pointer flex-col overflow-hidden rounded-[10px] border border-[rgba(31,36,24,0.16)] bg-[#F4F1E8] transition-shadow hover:shadow-md"
              >
                <Photo url={m.photoUrl} alt={`${brandName(m.brandId)} ${m.name}`} height="h-40" />
                <div className="flex flex-col gap-1.5 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" className="block max-w-full text-left text-xl font-bold leading-tight">
                        {m.name}
                      </button>
                      <span className="text-[11px] uppercase tracking-[0.06em] text-[#555B4A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                        {brandName(m.brandId)}
                      </span>
                    </div>
                    {price && <span className="whitespace-nowrap text-[15px] font-bold text-[#3F4E2C]">{price}</span>}
                  </div>
                  {m.note && <p className="text-[13px] leading-snug text-[#555B4A]">{m.note}</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {m.isOwned && <Chip tone="solid">Lo tengo</Chip>}
                    {listsOf(m).map((l) => (
                      <Chip key={l.id} tone="lume">{l.name}</Chip>
                    ))}
                    {movement && <Chip>{movement}</Chip>}
                    {m.frequencyHz != null && <Chip tone={m.frequencyHz >= 4 ? 'olive' : 'neutral'}>{m.frequencyHz} Hz</Chip>}
                    {tagNames(m.tagIds, data.tags, 'complication').map((c) => (
                      <Chip key={c}>{c}</Chip>
                    ))}
                    {m.diameterMm != null && <Chip>{m.diameterMm} mm</Chip>}
                    {!m.movement && <Chip tone="dashed">Completar</Chip>}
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
    </div>
  )
}
