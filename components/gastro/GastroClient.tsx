'use client'

import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { usePathname, useSearchParams } from 'next/navigation'
import { SECTION_THEME_COLOR, SPLASHES, setThemeColor } from '@/components/SectionSplash'
import { SectionRefreshProvider, useSectionData, useSectionRefresh } from '@/components/mybrain/useSectionData'
import { KINDS, KIND_ORDER } from '@/lib/gastro/constants'
import { getGastroData } from '@/lib/gastro/data'
import { saveSpace } from '@/lib/gastro/mutations'
import type { GastroConfig, GastroData, GastroEntry, GastroItem, GastroKind, GastroPurchase } from '@/lib/gastro/types'
import { supabase } from '@/lib/supabase'
import { CellarTab } from './CellarTab'
import { EntryForm } from './EntryForm'
import { ItemDetail } from './ItemDetail'
import { ItemForm } from './ItemForm'
import { ItemsTab } from './ItemsTab'
import { PurchaseForm } from './PurchaseForm'
import { SettingsTab } from './SettingsTab'
import { SpaceChoice } from './SpaceChoice'
import { BODY, DISPLAY, ErrorText, Icon, primaryButton } from './ui'

const db = supabase as unknown as SupabaseClient

type Tab = GastroKind | 'cellar' | 'settings'
const TAB_PARAM: Record<Tab, string> = { recipe: KINDS.recipe.tab, wine: KINDS.wine.tab, restaurant: KINDS.restaurant.tab, cellar: 'bodega', settings: 'ajustes' }

/** Lo que está abierto encima de la ficha */
type Form =
  | { type: 'item'; kind: GastroKind; item: GastroItem | null }
  | { type: 'entry'; item: GastroItem; entry: GastroEntry | null; fromCellar?: boolean }
  | { type: 'purchase'; item: GastroItem; purchase: GastroPurchase | null }

interface GastroClientProps {
  data: GastroData
  userId: string
  familyId: string
  /** Nombre de cada miembro de la familia */
  names: Record<string, string>
}

export default function GastroClient({ data: initial, userId, familyId, names }: GastroClientProps) {
  const { data, refresher } = useSectionData(initial, `gastro:${userId}`, () => getGastroData(db, userId, familyId))
  useEffect(() => {
    setThemeColor(SECTION_THEME_COLOR.gastro)
    return () => setThemeColor(SECTION_THEME_COLOR.finance)
  }, [])

  return (
    <SectionRefreshProvider value={refresher}>
      <div className="min-h-[calc(100vh-4rem)] text-[#2B1B17]" style={{ fontFamily: BODY }}>
        {data.config ? (
          <Section data={data} config={data.config} userId={userId} familyId={familyId} names={names} />
        ) : (
          <Setup familyId={familyId} userId={userId} familyHasCommon={data.familyHasCommon} />
        )}
      </div>
    </SectionRefreshProvider>
  )
}

function Setup({ familyId, userId, familyHasCommon }: { familyId: string; userId: string; familyHasCommon: boolean }) {
  const section = useSectionRefresh()
  const [value, setValue] = useState<GastroConfig>({ familyId, cellar: false })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-16 pt-10 sm:px-6">
      <div>
        <h1 className="text-[34px] leading-tight" style={{ fontFamily: DISPLAY }}>
          ¿Cómo quieres usar Gastro?
        </h1>
        <p className="mt-2 text-[17px] text-[#6E5D52]">Puedes cambiarlo cuando quieras en los ajustes.</p>
      </div>
      <SpaceChoice value={value} onChange={setValue} familyId={familyId} familyHasCommon={familyHasCommon} />
      <ErrorText>{error}</ErrorText>
      <button
        type="button"
        className={primaryButton}
        disabled={saving}
        onClick={async () => {
          setSaving(true)
          setError(null)
          try {
            await saveSpace(userId, value)
            await section.refresh()
          } catch {
            setError('No se ha podido guardar. Prueba otra vez.')
            setSaving(false)
          }
        }}
      >
        {saving ? 'Preparando…' : 'Empezar'}
      </button>
    </main>
  )
}

function Section({ data, config, userId, familyId, names }: { data: GastroData; config: GastroConfig; userId: string; familyId: string; names: Record<string, string> }) {
  const pathname = usePathname()
  const params = useSearchParams()
  const [tab, setTabState] = useState<Tab>(() => {
    const linked = data.items.find((item) => item.id === params.get('ficha'))
    if (linked) return linked.kind
    return (Object.keys(TAB_PARAM) as Tab[]).find((key) => TAB_PARAM[key] === params.get('tab')) ?? 'recipe'
  })
  const [openId, setOpenId] = useState<string | null>(params.get('ficha'))
  const [form, setForm] = useState<Form | null>(null)

  const setUrl = useCallback(
    (nextTab: Tab, id: string | null) => {
      const query = new URLSearchParams()
      if (nextTab !== 'recipe') query.set('tab', TAB_PARAM[nextTab])
      if (id) query.set('ficha', id)
      window.history.replaceState(null, '', query.size ? `${pathname}?${query}` : pathname)
    },
    [pathname],
  )
  const open = (id: string | null) => {
    setOpenId(id)
    setUrl(tab, id)
  }
  const setTab = (next: Tab) => {
    setTabState(next)
    setUrl(next, null)
    window.scrollTo({ top: 0 })
  }

  const tabs: { key: Tab; label: string }[] = [...KIND_ORDER.map((kind) => ({ key: kind, label: KINDS[kind].plural })), ...(config.cellar ? [{ key: 'cellar' as const, label: 'Bodega' }] : [])]
  const current: Tab = tab === 'cellar' && !config.cellar ? 'wine' : tab
  const item = data.items.find((candidate) => candidate.id === openId) ?? null
  const addKind: GastroKind | null = current === 'settings' ? null : current === 'cellar' ? 'wine' : current
  // En común, las notas llevan el nombre de cada uno
  const shownNames = config.familyId ? names : {}

  return (
    <>
      <div className="bg-[#4A1218] text-[#FBF6EA]">
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h1 className="text-[42px] leading-none" style={{ fontFamily: DISPLAY }}>
                Gastro
              </h1>
              <p className="mt-2 text-[16px] text-[#DFCDB0]">{SPLASHES.gastro.slogan}</p>
            </div>
            <button
              type="button"
              onClick={() => setTab('settings')}
              aria-label="Ajustes y listas"
              aria-pressed={current === 'settings'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#8C5A52] ${current === 'settings' ? 'bg-[#FBF6EA] text-[#4A1218]' : 'hover:bg-white/10'}`}
            >
              <Icon name="settings" />
            </button>
          </div>
          <nav aria-label="Apartados de Gastro" className="mt-4 flex gap-5 overflow-x-auto sm:gap-8">
            {tabs.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={current === key ? 'page' : undefined}
                className={`min-h-[48px] shrink-0 border-b-[3px] text-[16px] ${current === key ? 'border-[#C9CF9A] font-semibold' : 'border-transparent text-[#DFCDB0] hover:text-[#FBF6EA]'}`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-5 sm:px-6 lg:px-8">
        {current === 'settings' ? (
          <SettingsTab data={data} config={config} familyId={familyId} userId={userId} />
        ) : current === 'cellar' ? (
          <CellarTab items={data.items} onOpen={open} onOpenBottle={(wine) => setForm({ type: 'entry', item: wine, entry: null, fromCellar: true })} />
        ) : (
          <ItemsTab key={current} kind={current} items={data.items} options={data.options} onOpen={open} onAdd={() => setForm({ type: 'item', kind: current, item: null })} />
        )}
      </main>

      {addKind && data.items.some((candidate) => candidate.kind === addKind) && (
        <button
          type="button"
          onClick={() => setForm({ type: 'item', kind: addKind, item: null })}
          style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
          className="fixed right-4 z-50 flex h-14 items-center gap-2 rounded-full bg-[#5A1620] pl-5 pr-6 text-[16px] font-semibold text-[#FBF6EA] shadow-[0_8px_24px_rgba(43,10,14,0.4)] hover:bg-[#481018] lg:right-8"
        >
          <Icon name="plus" />
          {KINDS[addKind].add}
        </button>
      )}

      {item && !(form?.type === 'item' && form.item) && (
        <ItemDetail
          item={item}
          options={data.options}
          cellar={config.cellar}
          names={shownNames}
          onClose={() => open(null)}
          onEdit={() => setForm({ type: 'item', kind: item.kind, item })}
          onEntry={(entry) => setForm({ type: 'entry', item, entry })}
          onOpenBottle={() => setForm({ type: 'entry', item, entry: null, fromCellar: true })}
          onPurchase={(purchase) => setForm({ type: 'purchase', item, purchase })}
        />
      )}
      {form?.type === 'item' && (
        <ItemForm
          kind={form.kind}
          item={form.item}
          options={data.options}
          config={config}
          familyId={familyId}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            setForm(null)
            open(id)
          }}
        />
      )}
      {form?.type === 'entry' && (
        <EntryForm item={form.item} entry={form.entry} fromCellar={form.fromCellar} familyId={familyId} userId={userId} names={names} onClose={() => setForm(null)} />
      )}
      {form?.type === 'purchase' && <PurchaseForm item={form.item} purchase={form.purchase} familyId={familyId} userId={userId} onClose={() => setForm(null)} />}
    </>
  )
}
