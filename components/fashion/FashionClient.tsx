'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { SECTION_THEME_COLOR, SPLASHES, setThemeColor } from '@/components/SectionSplash'
import type { FashionData } from '@/lib/fashion/types'
import { tabUrl } from '@/lib/mybrain/section-share'
import { BrandCard } from './BrandCard'
import { BrandSheet, type BrandTarget } from './BrandSheet'
import { CategoriesSheet, Welcome } from './CategoriesSheet'
import { FilterBar } from './FilterBar'
import { MapTab } from './MapTab'
import { SuggestionsTab } from './SuggestionsTab'
import { NO_FILTERS, brandMatches, type Filters } from './filters'
import { BODY, DISPLAY, primaryButton } from './ui'

const TABS = [
  { key: 'marcas', label: 'Marcas' },
  { key: 'mapa', label: 'Mapa' },
  { key: 'descubrir', label: 'Descubrir' },
] as const
type TabKey = (typeof TABS)[number]['key']

/** `readOnly`: es la ropa de otra persona de la familia; se mira pero no se toca. */
export default function FashionClient({ data, readOnly = false }: { data: FashionData; readOnly?: boolean }) {
  const pathname = usePathname()
  const raw = useSearchParams().get('tab')
  // Descubrir busca marcas para una misma: no tiene sentido con lo de otra persona
  const tabs = readOnly ? TABS.filter((t) => t.key !== 'descubrir') : TABS
  const [tab, setTabState] = useState<TabKey>(tabs.find((t) => t.key === raw)?.key ?? 'marcas')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [target, setTarget] = useState<BrandTarget | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  // Cambio de pestaña en el cliente: sin volver a pedir datos al servidor.
  const setTab = (key: TabKey) => {
    setTabState(key)
    window.history.replaceState(null, '', tabUrl(pathname, key === 'marcas' ? null : key))
  }

  useEffect(() => {
    setThemeColor(SECTION_THEME_COLOR.ropa)
    return () => setThemeColor(SECTION_THEME_COLOR.finance)
  }, [])

  const closeBrand = useCallback(() => setTarget(null), [])
  const closeCategories = useCallback(() => setCategoriesOpen(false), [])

  const isNew = !readOnly && data.categories.length === 0 && data.brands.length === 0
  // Una categoría borrada no debe seguir filtrando
  const active = { ...filters, categoryIds: filters.categoryIds.filter((id) => data.categories.some((c) => c.id === id)) }
  const brands = data.brands.filter((b) => brandMatches(b, active))

  return (
    <div className="min-h-[calc(100dvh-4rem)] text-[#43303A]" style={{ fontFamily: BODY }}>
      <div className="bg-[#F9E4E6]">
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-8">
          <h1 className="text-[52px] font-semibold leading-none tracking-[-0.01em]" style={{ fontFamily: DISPLAY }}>
            Ropa
          </h1>
          <p className="mt-2 text-[21px] italic leading-snug text-[#7D3046]" style={{ fontFamily: DISPLAY }}>
            {SPLASHES.ropa.slogan}
          </p>
          {!isNew && (
            <nav aria-label="Partes de Ropa" className="mt-5 flex gap-7">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  aria-current={tab === t.key ? 'page' : undefined}
                  className={`min-h-[44px] border-b-[3px] text-[17px] ${tab === t.key ? 'border-[#96475E] font-medium text-[#7D3046]' : 'border-transparent text-[#6B5560] hover:text-[#7D3046]'}`}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          )}
          {isNew && <div className="h-6" />}
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 sm:px-6 lg:px-8">
        {isNew ? (
          <Welcome />
        ) : tab === 'descubrir' ? (
          <SuggestionsTab data={data} onSave={(suggestion) => setTarget({ id: null, suggestion })} />
        ) : (
          <div className="flex flex-col gap-4">
            <FilterBar data={data} filters={active} onChange={setFilters} shown={brands.length} onEditCategories={readOnly ? undefined : () => setCategoriesOpen(true)} />
            {tab === 'mapa' ? (
              <MapTab data={data} readOnly={readOnly} brands={brands} filters={active} onOpen={(id) => setTarget({ id })} />
            ) : brands.length === 0 ? (
              <p className="py-12 text-center text-[17px] text-[#7A636E]">
                {data.brands.length === 0 ? (readOnly ? 'Aún no hay marcas.' : 'Aún no hay marcas. Añade la primera con el botón de abajo.') : 'Ninguna marca coincide con estos filtros.'}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {brands.map((b) => (
                  <BrandCard key={b.id} brand={b} categories={data.categories} onOpen={() => setTarget({ id: b.id })} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {!readOnly && !isNew && tab !== 'descubrir' && (
        <button
          type="button"
          onClick={() => setTarget({ id: null })}
          style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
          className={`${primaryButton} fixed right-5 z-40 !h-14 shadow-[0_12px_28px_-8px_rgba(125,48,70,0.6)] lg:right-8`}
        >
          Añadir marca
        </button>
      )}

      <BrandSheet target={target} data={data} readOnly={readOnly} onClose={closeBrand} />
      <CategoriesSheet open={categoriesOpen} data={data} onClose={closeCategories} />
    </div>
  )
}
