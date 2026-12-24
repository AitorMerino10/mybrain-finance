'use client'

import { useEffect, useState } from 'react'
import { SECTION_THEME_COLOR, setThemeColor } from '@/components/SectionSplash'
import { usePathname, useSearchParams } from 'next/navigation'
import type { WatchData } from '@/lib/watches/types'
import { getWatchData } from '@/lib/watches/data'
import { supabase } from '@/lib/supabase'
import { SectionRefreshProvider, useSectionData } from '@/components/mybrain/useSectionData'
import { tabUrl } from '@/lib/mybrain/section-share'
import { BrandsTab } from './BrandsTab'
import { ModelsTab } from './ModelsTab'
import { ListsTab } from './ListsTab'
import { MapTab } from './MapTab'
import { ResourcesPanel } from './ResourcesPanel'
import { BrandSheet } from './BrandSheet'
import { ModelSheet } from './ModelSheet'
import { CaptureSheet } from './CaptureSheet'
import { BrandView, ModelView } from './ReadOnlySheets'
import { DISPLAY, MONO, SERIF, ghostButton } from './ui'

const TABS = [
  { key: 'marcas', label: 'Marcas' },
  { key: 'modelos', label: 'Modelos' },
  { key: 'listas', label: 'Listas' },
  { key: 'mapa', label: 'Mapa' },
] as const
type TabKey = (typeof TABS)[number]['key'] | 'recursos'

/** `readOnly`: son los relojes de otra persona de la familia; se miran pero no se tocan. */
export default function WatchesClient({ data: initialData, userId, readOnly = false }: { data: WatchData; userId: string; readOnly?: boolean }) {
  // Aquí solo se lee: las fotos apuntadas como enlace las copia el servidor al abrir la sección
  const { data, refresher } = useSectionData(initialData, `relojes:${userId}`, () => getWatchData(supabase, userId, { readOnly: true }))
  const pathname = usePathname()
  const params = useSearchParams()
  const raw = params.get('tab')
  const [tab, setTabState] = useState<TabKey>(
    raw === 'modelos' || raw === 'listas' || raw === 'mapa' || raw === 'recursos' ? raw : 'marcas',
  )

  const [brandSheet, setBrandSheet] = useState<{ id: string | null } | null>(null)
  const [modelSheet, setModelSheet] = useState<{ id: string | null; brandId?: string } | null>(null)
  const [capture, setCapture] = useState(false)

  // Cambio de pestaña en el cliente: sin volver a pedir datos al servidor.
  const setTab = (key: TabKey) => {
    setTabState(key)
    window.history.replaceState(null, '', tabUrl(pathname, key === 'marcas' ? null : key))
  }
  // La barra de arriba del navegador en verde (y vuelta al azul de Finance al salir).
  useEffect(() => {
    setThemeColor(SECTION_THEME_COLOR.relojes)
    return () => setThemeColor(SECTION_THEME_COLOR.finance)
  }, [])

  const owned = data.models.filter((m) => m.isOwned).length
  const brand = brandSheet?.id ? data.brands.find((b) => b.id === brandSheet.id) ?? null : null
  const model = modelSheet?.id ? data.models.find((m) => m.id === modelSheet.id) ?? null : null

  return (
    <SectionRefreshProvider value={refresher}>
    <div
      className="-mx-4 -my-6 min-h-[calc(100vh-4rem)] bg-[#F4EFE3] px-4 pb-32 pt-5 text-[#1B2A22] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
      style={{ fontFamily: DISPLAY }}
    >
      <div className="-mx-4 -mt-5 mb-5 border-b border-[rgba(201,165,92,0.35)] bg-[#183A2B] px-4 pt-6 text-[#F4EFE3] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5">
          <header className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[42px] font-bold leading-none tracking-tight" style={{ fontFamily: SERIF }}>
                Watches
              </h1>
              <p className="mt-1.5 text-[17px] italic text-[#C9D3C8]" style={{ fontFamily: SERIF }}>
                No es lujo ni estatus: es la historia que hay detrás
              </p>
            </div>
            <div className="flex items-end gap-4">
              <dl className="hidden gap-5 text-right text-[11px] uppercase tracking-[0.12em] text-[#C9D3C8] sm:flex">
                <div>
                  <dt className="sr-only">Marcas</dt>
                  <dd className="text-[26px] normal-case tracking-normal text-[#F4EFE3]" style={{ fontFamily: SERIF }}>{data.brands.length}</dd>
                  <dd>marcas</dd>
                </div>
                <div>
                  <dt className="sr-only">Modelos</dt>
                  <dd className="text-[26px] normal-case tracking-normal text-[#F4EFE3]" style={{ fontFamily: SERIF }}>{data.models.length}</dd>
                  <dd>modelos</dd>
                </div>
                <div>
                  <dt className="sr-only">{readOnly ? 'Los tiene' : 'Los tengo'}</dt>
                  <dd className="text-[26px] normal-case tracking-normal text-[#C9A55C]" style={{ fontFamily: SERIF }}>{owned}</dd>
                  <dd>{readOnly ? 'tiene' : 'tengo'}</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => setTab('recursos')}
                aria-label="Recursos: libros y tiendas"
                aria-pressed={tab === 'recursos'}
                className={`flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(201,165,92,0.5)] ${tab === 'recursos' ? 'bg-[#C9A55C] text-[#183A2B]' : 'text-[#F4EFE3] hover:bg-[rgba(244,239,227,0.08)]'}`}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
                  <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z" />
                  <path d="M4 19a2 2 0 012-2h13" />
                </svg>
              </button>
            </div>
          </header>

          <nav aria-label="Secciones de relojes" className="-mb-px flex gap-7 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={tab === t.key ? 'page' : undefined}
                className={`shrink-0 border-b-2 pb-3 pt-1 text-[12px] uppercase tracking-[0.16em] ${
                  tab === t.key ? 'border-[#C9A55C] font-semibold text-[#C9A55C]' : 'border-transparent text-[#C9D3C8] hover:text-[#F4EFE3]'
                }`}
                style={{ fontFamily: MONO }}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4">
        {!readOnly && (tab === 'marcas' || tab === 'modelos') && (
          <div className="flex justify-end">
            <button
              type="button"
              className={ghostButton}
              onClick={() => (tab === 'marcas' ? setBrandSheet({ id: null }) : setModelSheet({ id: null }))}
            >
              {tab === 'marcas' ? '+ Marca con detalle' : '+ Modelo con detalle'}
            </button>
          </div>
        )}

        {tab === 'marcas' && <BrandsTab data={data} readOnly={readOnly} onOpen={(b) => setBrandSheet({ id: b.id })} />}
        {tab === 'modelos' && <ModelsTab data={data} userId={userId} readOnly={readOnly} onOpen={(m) => setModelSheet({ id: m.id })} />}
        {tab === 'listas' && (
          <ListsTab data={data} readOnly={readOnly} onOpenModel={(id) => setModelSheet({ id })} onOpenBrand={(id) => setBrandSheet({ id })} />
        )}
        {tab === 'mapa' && <MapTab data={data} onOpen={(b) => setBrandSheet({ id: b.id })} />}
        {tab === 'recursos' && (
          <section className="flex flex-col gap-3">
            <h2 className="text-[30px] font-semibold" style={{ fontFamily: SERIF }}>Recursos</h2>
            <ResourcesPanel resources={data.resources} readOnly={readOnly} />
          </section>
        )}
      </div>

      {readOnly ? (
        <>
          <BrandView brand={modelSheet ? null : brand} data={data} onClose={() => setBrandSheet(null)} onOpenModel={(id) => setModelSheet({ id })} />
          <ModelView model={model} data={data} onClose={() => setModelSheet(null)} />
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setCapture(true)}
            style={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
            className="fixed right-5 z-50 flex h-14 items-center gap-2 rounded-full border border-[#C9A55C] bg-[#183A2B] px-6 text-[14px] font-semibold uppercase tracking-[0.14em] text-[#F4EFE3] shadow-[0_8px_24px_rgba(0,0,0,0.25)] lg:right-8"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
            APUNTAR
          </button>

          <BrandSheet
            open={!!brandSheet && !modelSheet}
            brand={brand}
            data={data}
            userId={userId}
            onClose={() => setBrandSheet(null)}
            onOpenModel={(id) => setModelSheet({ id })}
            onNewModel={(brandId) => setModelSheet({ id: null, brandId })}
          />
          <ModelSheet
            open={!!modelSheet}
            model={model}
            data={data}
            userId={userId}
            defaultBrandId={modelSheet?.brandId ?? null}
            onClose={() => setModelSheet(null)}
          />
          <CaptureSheet
            open={capture}
            data={data}
            userId={userId}
            onClose={() => setCapture(false)}
            onManual={() => {
              setCapture(false)
              setModelSheet({ id: null })
            }}
          />
        </>
      )}
    </div>
    </SectionRefreshProvider>
  )
}
