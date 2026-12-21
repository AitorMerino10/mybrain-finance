'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SECTION_THEME_COLOR, SPLASHES, setThemeColor } from '@/components/SectionSplash'
import type { FashionData } from '@/lib/fashion/types'
import { tabUrl } from '@/lib/mybrain/section-share'
import { BrandCard } from './BrandCard'
import { BrandSheet, type BrandTarget } from './BrandSheet'
import { FilterBar } from './FilterBar'
import { MapTab } from './MapTab'
import { SettingsTab, Welcome } from './SettingsTab'
import { SuggestionsTab } from './SuggestionsTab'
import { NO_FILTERS, brandMatches, type Filters } from './filters'
import { BODY, DISPLAY, primaryButton } from './ui'
import { ReloadProvider, useFashionData } from './useFashionData'

const TABS = [
  { key: 'marcas', label: 'Marcas' },
  { key: 'mapa', label: 'Mapa' },
  { key: 'descubrir', label: 'Descubrir' },
  { key: 'config', label: 'Configuración' },
] as const
type TabKey = (typeof TABS)[number]['key']

/** `readOnly`: es la ropa de otra persona de la familia; se mira pero no se toca. */
export default function FashionClient({
  data: initial,
  readOnly = false,
  ownerId,
  ownerName,
}: {
  data: FashionData
  readOnly?: boolean
  ownerId: string
  ownerName: string
}) {
  const router = useRouter()
  const { data, reload } = useFashionData(initial, ownerId)
  const pathname = usePathname()
  const raw = useSearchParams().get('tab')
  const [tab, setTabState] = useState<TabKey>(TABS.find((t) => t.key === raw)?.key ?? 'marcas')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [target, setTarget] = useState<BrandTarget | null>(null)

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

  const isNew = !readOnly && data.categories.length === 0 && data.brands.length === 0
  // Una categoría borrada no debe seguir filtrando
  const active = useMemo(
    () => ({ ...filters, categoryIds: filters.categoryIds.filter((id) => data.categories.some((c) => c.id === id)) }),
    [filters, data.categories],
  )
  const brands = useMemo(() => data.brands.filter((b) => brandMatches(b, active)), [data.brands, active])

  return (
    <ReloadProvider value={reload}>
    <div className="min-h-[calc(100dvh-4rem)] text-[#2B211A]" style={{ fontFamily: BODY }}>
      <div className="bg-[#F2CFA5]">
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-8">
          <h1 className="text-[46px] font-semibold leading-none tracking-[-0.01em]" style={{ fontFamily: DISPLAY }}>
            Moda
          </h1>
          <p className="mt-2 text-[17px] leading-snug text-[#5F5042]">
            {SPLASHES.ropa.slogan}
          </p>
          {!isNew && (
            <nav aria-label="Partes de Moda" className="-mx-4 mt-5 flex gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:gap-7 sm:px-0 [&::-webkit-scrollbar]:hidden">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  aria-current={tab === t.key ? 'page' : undefined}
                  className={`min-h-[44px] shrink-0 border-b-[3px] text-[16px] ${tab === t.key ? 'border-[#873709] font-medium text-[#873709]' : 'border-transparent text-[#5F5042] hover:text-[#8F3D0E]'}`}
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
          <SuggestionsTab data={data} owner={readOnly ? { id: ownerId, name: ownerName } : undefined} onOpen={(id) => setTarget({ id })} />
        ) : tab === 'config' ? (
          <SettingsTab data={data} ownerName={readOnly ? ownerName : undefined} onGoMine={() => router.push(`${pathname}?tab=config`)} />
        ) : (
          <div className="flex flex-col gap-4">
            <FilterBar data={data} filters={active} onChange={setFilters} shown={brands.length} />
            {tab === 'mapa' ? (
              <MapTab data={data} readOnly={readOnly} brands={brands} filters={active} onOpen={(id, storeId) => setTarget({ id, storeId })} />
            ) : brands.length === 0 ? (
              <p className="py-12 text-center text-[17px] text-[#6F5F50]">
                {data.brands.length === 0 ? (readOnly ? 'Aún no hay marcas.' : 'Aún no hay marcas. Añade la primera con el botón de abajo.') : 'Ninguna marca coincide con estos filtros.'}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {brands.map((b) => (
                  <BrandCard
                    key={b.id}
                    brand={b}
                    categories={data.categories}
                    city={active.place?.kind === 'city' ? active.place.city : undefined}
                    onOpen={() => setTarget({ id: b.id })}
                    canDelete={!readOnly}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {!readOnly && !isNew && (tab === 'marcas' || tab === 'mapa') && (
        <button
          type="button"
          onClick={() => setTarget({ id: null })}
          style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
          className={`${primaryButton} fixed right-5 z-40 !h-14 shadow-[0_12px_28px_-8px_rgba(120,60,15,0.6)] lg:right-8`}
        >
          Añadir marca
        </button>
      )}

      <BrandSheet target={target} data={data} readOnly={readOnly} onClose={closeBrand} />
    </div>
    </ReloadProvider>
  )
}
