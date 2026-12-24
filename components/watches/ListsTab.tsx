'use client'

import { useEffect, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { Reorder, useDragControls } from 'framer-motion'
import type { WatchData, WatchListItem } from '@/lib/watches/types'
import { addToList, createList, deleteList, removeListItem, renameList, reorderList } from '@/lib/watches/mutations'
import { MONO, ToggleChip, ghostButton, inputClass, SERIF } from './ui'
import { ModelRowContent, Thumb } from './ModelRow'
import { countryName, formatPrice } from '@/lib/watches/constants'

function ItemRow({
  item,
  index,
  data,
  ranked,
  readOnly,
  onOpen,
  onRemove,
  onDragEnd,
}: {
  item: WatchListItem
  index: number
  data: WatchData
  ranked: boolean
  readOnly: boolean
  onOpen: () => void
  onRemove: () => void
  onDragEnd: () => void
}) {
  const controls = useDragControls()
  const model = item.modelId ? data.models.find((m) => m.id === item.modelId) ?? null : null
  const brand = item.brandId ? data.brands.find((b) => b.id === item.brandId) ?? null : null
  const label = model ? model.name : brand?.name ?? '—'
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      className="flex items-stretch overflow-hidden rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1]"
    >
      {ranked && (
        <span
          role={readOnly ? undefined : 'button'}
          aria-label={readOnly ? undefined : `Mantén pulsado y arrastra para mover ${label}`}
          onPointerDown={readOnly ? undefined : (e) => controls.start(e)}
          className={`flex w-12 shrink-0 select-none flex-col items-center justify-center gap-1 bg-[#F4EFE3] text-[#183A2B] ${readOnly ? '' : 'touch-none cursor-grab active:cursor-grabbing'}`}
        >
          <span className="text-[22px] font-semibold leading-none" style={{ fontFamily: SERIF }}>{index + 1}</span>
          {!readOnly && (
            <svg className="h-4 w-4 text-[#7C857C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden>
              <path d="M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01" />
            </svg>
          )}
        </span>
      )}
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 p-2 pr-1 text-left hover:bg-[#F1EBDD]">
        {model ? (
          <ModelRowContent model={model} data={data} />
        ) : (
          <>
            <Thumb url={null} alt={label} label="Marca" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[20px] font-semibold leading-tight" style={{ fontFamily: SERIF }}>{label}</span>
              <span className="mt-0.5 block truncate text-[11px] uppercase tracking-[0.04em] text-[#56645A]" style={{ fontFamily: MONO }}>
                {[countryName(brand?.countryCode), brand?.minPrice != null ? `Desde ${formatPrice(brand.minPrice)}` : null].filter(Boolean).join(' · ') || 'Marca'}
              </span>
            </span>
          </>
        )}
      </button>
      {!readOnly && (
        <button type="button" onClick={onRemove} aria-label={`Quitar ${label} de la lista`} className="flex w-10 shrink-0 items-center justify-center text-[#56645A] hover:bg-[rgba(24,58,43,0.1)]">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </Reorder.Item>
  )
}

export function ListsTab({
  data,
  readOnly = false,
  onOpenModel,
  onOpenBrand,
}: {
  data: WatchData
  readOnly?: boolean
  onOpenModel: (id: string) => void
  onOpenBrand: (id: string) => void
}) {
  const section = useSectionRefresh()
  const [activeId, setActiveId] = useState<string | null>(data.lists[0]?.id ?? null)
  const active = data.lists.find((l) => l.id === activeId) ?? data.lists[0] ?? null
  const [items, setItems] = useState<WatchListItem[]>(active?.items ?? [])
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setItems(active?.items ?? []), [active])

  async function run(fn: () => Promise<unknown>) {
    setError(null)
    try {
      await fn()
      section.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    }
  }

  const candidates = active && !readOnly
    ? [
        ...data.models
          .filter((m) => !active.items.some((i) => i.modelId === m.id))
          .map((m) => ({
            key: `m:${m.id}`,
            label: m.name,
            sub: data.brands.find((b) => b.id === m.brandId)?.name ?? 'Modelo',
            photo: m.photoUrl,
            isBrand: false,
          })),
        ...data.brands
          .filter((b) => !active.items.some((i) => i.brandId === b.id))
          .map((b) => ({ key: `b:${b.id}`, label: b.name, sub: 'Marca', photo: null as string | null, isBrand: true })),
      ].sort((a, b) => `${a.sub} ${a.label}`.localeCompare(`${b.sub} ${b.label}`, 'es'))
    : []
  const q = adding.trim().toLowerCase()
  const matches = q ? candidates.filter((c) => `${c.sub} ${c.label}`.toLowerCase().includes(q)).slice(0, 8) : []

  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {data.lists.map((l) => (
          <ToggleChip key={l.id} active={active?.id === l.id} onClick={() => setActiveId(l.id)}>
            {l.name} <span className="opacity-70">{l.items.length}</span>
          </ToggleChip>
        ))}
      </div>
      {!readOnly && (
        <div className="flex gap-2">
          <input className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nueva lista" aria-label="Nombre de la nueva lista" />
          <button
            type="button"
            className={ghostButton}
            disabled={!newName.trim()}
            onClick={() =>
              run(async () => {
                const id = await createList(newName, data.lists.length)
                setNewName('')
                setActiveId(id)
              })
            }
          >
            Crear
          </button>
        </div>
      )}
      {readOnly && data.lists.length === 0 && <p className="py-10 text-center text-sm text-[#56645A]">Aún no hay listas.</p>}

      {active && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[30px] font-semibold leading-tight" style={{ fontFamily: SERIF }}>{active.name}</h2>
            {!readOnly && (
              <div className="flex gap-1">
                <button
                  type="button"
                  className={ghostButton}
                  onClick={() => {
                    const name = window.prompt('Nuevo nombre', active.name)
                    if (name && name.trim()) run(() => renameList(active.id, name))
                  }}
                >
                  Renombrar
                </button>
                <button
                  type="button"
                  className={ghostButton}
                  onClick={() => {
                    if (window.confirm(`¿Borrar la lista ${active.name}? Los relojes no se borran.`)) run(() => deleteList(active.id))
                  }}
                >
                  Borrar
                </button>
              </div>
            )}
          </div>
          {items.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[rgba(27,42,34,0.35)] p-6 text-center text-sm text-[#56645A]">
              {readOnly ? 'Lista vacía.' : 'Todavía vacía. Busca abajo un modelo o una marca que ya tengas apuntado.'}
            </p>
          ) : (
            <>
            {active.isRanked && !readOnly && items.length > 1 && (
              <p className="text-xs text-[#56645A]">Para cambiar el orden, mantén pulsado el número y arrastra. Toca un reloj para ver su ficha.</p>
            )}
            <Reorder.Group axis="y" values={items} onReorder={setItems} className="flex flex-col gap-2">
              {items.map((item, index) => {
                return (
                  <ItemRow
                    key={item.id}
                    item={item}
                    index={index}
                    data={data}
                    ranked={active.isRanked}
                    readOnly={readOnly}
                    onOpen={() => (item.modelId ? onOpenModel(item.modelId) : item.brandId && onOpenBrand(item.brandId))}
                    onRemove={() => run(() => removeListItem(item.id))}
                    onDragEnd={() => run(() => reorderList(items.map((i) => i.id)))}
                  />
                )
              })}
            </Reorder.Group>
            </>
          )}
          {candidates.length > 0 && (
            <div className="flex flex-col gap-2">
              <input
                className={inputClass}
                value={adding}
                onChange={(e) => setAdding(e.target.value)}
                placeholder="Añadir: busca un modelo o una marca que ya tengas"
                aria-label="Buscar modelo o marca para añadir"
              />
              {q && matches.length === 0 && (
                <p className="text-sm text-[#56645A]">No tienes ningún modelo ni marca con ese nombre. Apúntalo primero con el botón Apuntar.</p>
              )}
              {matches.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() =>
                    run(async () => {
                      const [kind, id] = c.key.split(':')
                      await addToList(active.id, kind === 'm' ? { modelId: id } : { brandId: id }, active.items.length)
                      setAdding('')
                    })
                  }
                  className="flex items-center gap-3 rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] px-3 py-2 text-left hover:bg-[#F1EBDD]"
                >
                  <Thumb url={c.photo} alt={c.label} label={c.isBrand ? 'Marca' : '⌚'} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {c.sub}
                    </span>
                    <span className="block truncate text-[16px] font-bold">{c.label}</span>
                  </span>
                  <span className="text-2xl font-bold text-[#183A2B]" aria-hidden>+</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
      {error && <p className="text-sm text-[#9A3F12]">{error}</p>}
    </div>
  )
}
