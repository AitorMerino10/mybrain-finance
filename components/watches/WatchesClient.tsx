'use client'

import { useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import type { WatchData } from '@/lib/watches/types'
import { BrandsTab } from './BrandsTab'
import { ModelsTab } from './ModelsTab'
import { ListsTab } from './ListsTab'
import { MapTab } from './MapTab'
import { ResourcesPanel } from './ResourcesPanel'
import { BrandSheet } from './BrandSheet'
import { ModelSheet } from './ModelSheet'
import { CaptureSheet } from './CaptureSheet'
import { DISPLAY, MONO, ghostButton } from './ui'

const TABS = [
  { key: 'marcas', label: 'Marcas' },
  { key: 'modelos', label: 'Modelos' },
  { key: 'listas', label: 'Listas' },
  { key: 'mapa', label: 'Mapa' },
] as const
type TabKey = (typeof TABS)[number]['key'] | 'recursos'

export default function WatchesClient({ data, userId }: { data: WatchData; userId: string }) {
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
    window.history.replaceState(null, '', key === 'marcas' ? pathname : `${pathname}?tab=${key}`)
  }
  const owned = data.models.filter((m) => m.isOwned).length
  const brand = brandSheet?.id ? data.brands.find((b) => b.id === brandSheet.id) ?? null : null
  const model = modelSheet?.id ? data.models.find((m) => m.id === modelSheet.id) ?? null : null

  return (
    <div
      className="-mx-4 -my-6 min-h-[calc(100vh-4rem)] bg-[#E4E0D2] px-4 pb-32 pt-5 text-[#1F2418] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
      style={{ fontFamily: DISPLAY }}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <header className="flex items-end justify-between gap-3">
          <div>
            <span className="text-[11px] tracking-[0.1em] text-[#555B4A]" style={{ fontFamily: MONO }}>
              MYBRAIN
            </span>
            <h1 className="text-[32px] font-bold leading-none tracking-tight">Watches</h1>
          </div>
          <div className="flex items-end gap-4">
            <dl className="flex gap-4 text-right text-xs text-[#555B4A]">
              <div>
                <dt className="sr-only">Marcas</dt>
                <dd className="text-lg font-bold text-[#1F2418]">{data.brands.length}</dd>
                <dd>marcas</dd>
              </div>
              <div>
                <dt className="sr-only">Modelos</dt>
                <dd className="text-lg font-bold text-[#1F2418]">{data.models.length}</dd>
                <dd>modelos</dd>
              </div>
              <div>
                <dt className="sr-only">Los tengo</dt>
                <dd className="text-lg font-bold text-[#3F4E2C]">{owned}</dd>
                <dd>tengo</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={() => setTab('recursos')}
              aria-label="Recursos: libros y tiendas"
              aria-pressed={tab === 'recursos'}
              className={`flex h-11 w-11 items-center justify-center rounded-lg ${tab === 'recursos' ? 'bg-[#3F4E2C] text-[#F4F1E8]' : 'bg-[#F4F1E8] text-[#2F3A21]'}`}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z" />
                <path d="M4 19a2 2 0 012-2h13" />
              </svg>
            </button>
          </div>
        </header>

        <nav aria-label="Secciones de relojes" className="grid grid-cols-4 overflow-hidden rounded-lg border-[1.5px] border-[#1F2418]">
          {TABS.map((t, i) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key ? 'page' : undefined}
              className={`py-2.5 text-xs tracking-[0.04em] ${i ? 'border-l-[1.5px] border-[#1F2418]' : ''} ${
                tab === t.key ? 'bg-[#1F2418] text-[#F4F1E8]' : 'text-[#1F2418] hover:bg-[rgba(63,78,44,0.08)]'
              }`}
              style={{ fontFamily: MONO }}
            >
              {t.label.toUpperCase()}
            </button>
          ))}
        </nav>

        {(tab === 'marcas' || tab === 'modelos') && (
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

        {tab === 'marcas' && <BrandsTab data={data} onOpen={(b) => setBrandSheet({ id: b.id })} />}
        {tab === 'modelos' && <ModelsTab data={data} userId={userId} onOpen={(m) => setModelSheet({ id: m.id })} />}
        {tab === 'listas' && (
          <ListsTab data={data} onOpenModel={(id) => setModelSheet({ id })} onOpenBrand={(id) => setBrandSheet({ id })} />
        )}
        {tab === 'mapa' && <MapTab data={data} onOpen={(b) => setBrandSheet({ id: b.id })} />}
        {tab === 'recursos' && (
          <section className="flex flex-col gap-3">
            <h2 className="text-2xl font-bold">Recursos</h2>
            <ResourcesPanel resources={data.resources} />
          </section>
        )}
      </div>

      <button
        type="button"
        onClick={() => setCapture(true)}
        style={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        className="fixed right-5 z-50 flex h-14 items-center gap-2 rounded-lg bg-[#D9662B] px-5 text-[15px] font-bold tracking-[0.04em] text-[#1F2418] shadow-[0_8px_24px_rgba(0,0,0,0.25)] lg:right-8"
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
    </div>
  )
}
