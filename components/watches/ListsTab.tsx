'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Reorder, useDragControls } from 'framer-motion'
import type { WatchData, WatchListItem } from '@/lib/watches/types'
import { addToList, createList, deleteList, removeListItem, renameList, reorderList } from '@/lib/watches/mutations'
import { ToggleChip, ghostButton, inputClass } from './ui'

function Thumb({ url, alt, isBrand }: { url: string | null; alt: string; isBrand: boolean }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
  }
  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#D3CDB9] text-[10px] font-bold uppercase tracking-[0.06em] text-[#6F6B57]" style={{ fontFamily: "'IBM Plex Mono', monospace" }} aria-hidden>
      {isBrand ? 'Marca' : '⌚'}
    </span>
  )
}

function ItemRow({
  item,
  index,
  label,
  sub,
  photo,
  ranked,
  onRemove,
  onDragEnd,
}: {
  item: WatchListItem
  index: number
  label: string
  sub: string
  photo: string | null
  ranked: boolean
  onRemove: () => void
  onDragEnd: () => void
}) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      className="flex items-center gap-3 rounded-[10px] border border-[rgba(31,36,24,0.16)] bg-[#F4F1E8] px-3 py-2.5"
    >
      {ranked && <span className="w-6 text-center text-xl font-bold text-[#3F4E2C]">{index + 1}</span>}
      <Thumb url={photo} alt={label} isBrand={!item.modelId} />
      <div className="min-w-0 flex-1">
        <span className="block text-[11px] uppercase tracking-[0.06em] text-[#555B4A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
          {sub}
        </span>
        <span className="block truncate text-[16px] font-bold">{label}</span>
      </div>
      <button type="button" onClick={onRemove} aria-label={`Quitar ${label} de la lista`} className="flex h-11 w-11 items-center justify-center rounded-lg text-[#555B4A] hover:bg-[rgba(63,78,44,0.1)]">
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {ranked && (
        <button
          type="button"
          aria-label={`Arrastrar ${label}`}
          onPointerDown={(e) => controls.start(e)}
          className="flex h-11 w-9 touch-none cursor-grab items-center justify-center text-[#8A8670] active:cursor-grabbing"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
            <path d="M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01" />
          </svg>
        </button>
      )}
    </Reorder.Item>
  )
}

export function ListsTab({ data }: { data: WatchData }) {
  const router = useRouter()
  const [activeId, setActiveId] = useState<string | null>(data.lists[0]?.id ?? null)
  const active = data.lists.find((l) => l.id === activeId) ?? data.lists[0] ?? null
  const [items, setItems] = useState<WatchListItem[]>(active?.items ?? [])
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setItems(active?.items ?? []), [active])

  const labelFor = (i: WatchListItem) => {
    if (i.modelId) {
      const m = data.models.find((x) => x.id === i.modelId)
      return { label: m?.name ?? '—', sub: data.brands.find((b) => b.id === m?.brandId)?.name ?? 'Modelo', photo: m?.photoUrl ?? null }
    }
    return { label: data.brands.find((b) => b.id === i.brandId)?.name ?? '—', sub: 'Marca', photo: null }
  }

  async function run(fn: () => Promise<unknown>) {
    setError(null)
    try {
      await fn()
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    }
  }

  const candidates = active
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

      {active && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl font-bold">{active.name}</h2>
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
          </div>
          {items.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[rgba(31,36,24,0.35)] p-6 text-center text-sm text-[#555B4A]">
              Todavía vacía. Busca abajo un modelo o una marca que ya tengas apuntado.
            </p>
          ) : (
            <Reorder.Group axis="y" values={items} onReorder={setItems} className="flex flex-col gap-2">
              {items.map((item, index) => {
                const { label, sub, photo } = labelFor(item)
                return (
                  <ItemRow
                    key={item.id}
                    item={item}
                    index={index}
                    label={label}
                    sub={sub}
                    photo={photo}
                    ranked={active.isRanked}
                    onRemove={() => run(() => removeListItem(item.id))}
                    onDragEnd={() => run(() => reorderList(items.map((i) => i.id)))}
                  />
                )
              })}
            </Reorder.Group>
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
                <p className="text-sm text-[#555B4A]">No tienes ningún modelo ni marca con ese nombre. Apúntalo primero con el botón Apuntar.</p>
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
                  className="flex items-center gap-3 rounded-[10px] border border-[rgba(31,36,24,0.16)] bg-[#F4F1E8] px-3 py-2 text-left hover:bg-[#ECE8DC]"
                >
                  <Thumb url={c.photo} alt={c.label} isBrand={c.isBrand} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] uppercase tracking-[0.06em] text-[#555B4A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {c.sub}
                    </span>
                    <span className="block truncate text-[16px] font-bold">{c.label}</span>
                  </span>
                  <span className="text-2xl font-bold text-[#3F4E2C]" aria-hidden>+</span>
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
