'use client'

import { useMemo, useState } from 'react'
import type { WatchBrand, WatchData } from '@/lib/watches/types'
import { BRAND_TYPES, PRICE_TIERS, countryName, tierLabel } from '@/lib/watches/constants'
import { tagNames } from '@/lib/watches/tags'
import { Chip, Photo, ToggleChip, WebLink, inputClass } from './ui'

export function BrandsTab({ data, onOpen }: { data: WatchData; onOpen: (brand: WatchBrand) => void }) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [tier, setTier] = useState<string | null>(null)
  const [style, setStyle] = useState<string | null>(null)

  const styles = useMemo(() => {
    const used = new Set(data.brands.flatMap((b) => b.tagIds))
    return data.tags.filter((t) => t.kind === 'style' && used.has(t.id))
  }, [data])

  const brands = data.brands.filter((b) => {
    if (type && b.type !== type) return false
    if (tier && b.priceTier !== tier) return false
    if (style && !b.tagIds.includes(style)) return false
    if (query) {
      const hay = `${b.name} ${countryName(b.countryCode) ?? ''} ${b.note ?? ''}`.toLowerCase()
      if (!hay.includes(query.toLowerCase())) return false
    }
    return true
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
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <ToggleChip active={!type} onClick={() => setType(null)}>
          Todas
        </ToggleChip>
        {BRAND_TYPES.map((t) => (
          <ToggleChip key={t.value} active={type === t.value} onClick={() => setType(type === t.value ? null : t.value)}>
            {t.label}
          </ToggleChip>
        ))}
        {PRICE_TIERS.filter((t) => data.brands.some((b) => b.priceTier === t.value)).map((t) => (
          <ToggleChip key={t.value} active={tier === t.value} onClick={() => setTier(tier === t.value ? null : t.value)}>
            {t.label}
          </ToggleChip>
        ))}
        {styles.map((s) => (
          <ToggleChip key={s.id} active={style === s.id} onClick={() => setStyle(style === s.id ? null : s.id)}>
            {s.name}
          </ToggleChip>
        ))}
      </div>

      {brands.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#555B4A]">
          {data.brands.length === 0 ? 'Aún no tienes marcas. Pulsa Apuntar para añadir la primera.' : 'Ninguna marca coincide.'}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => {
            const modelCount = data.models.filter((m) => m.brandId === b.id).length
            const incomplete = !b.countryCode || !b.type
            return (
              <article
                key={b.id}
                className="flex cursor-pointer flex-col overflow-hidden rounded-[10px] border border-[rgba(31,36,24,0.16)] bg-[#F4F1E8] transition-shadow hover:shadow-md"
                onClick={() => onOpen(b)}
              >
                <Photo url={b.photoUrl} alt={b.name} height="h-32" />
                <div className="flex flex-col gap-1.5 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" className="block max-w-full truncate text-left text-xl font-bold leading-tight">
                        {b.name}
                      </button>
                      <span className="text-[11px] uppercase tracking-[0.06em] text-[#555B4A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                        {countryName(b.countryCode) ?? 'Sin país'}
                        {modelCount > 0 ? ` · ${modelCount} ${modelCount === 1 ? 'modelo' : 'modelos'}` : ''}
                      </span>
                    </div>
                    <WebLink url={b.url} />
                  </div>
                  {b.note && <p className="text-[13px] leading-snug text-[#555B4A]">{b.note}</p>}
                  <div className="mt-0.5 flex flex-wrap gap-1.5">
                    {b.type && <Chip tone={b.type === 'classic' ? 'olive' : 'lume'}>{b.type === 'classic' ? 'Clásica' : 'Microbrand'}</Chip>}
                    {b.priceTier && <Chip>{tierLabel(b.priceTier)}</Chip>}
                    {tagNames(b.tagIds, data.tags, 'style').map((s) => (
                      <Chip key={s}>{s}</Chip>
                    ))}
                    {incomplete && <Chip tone="dashed">Completar</Chip>}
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
