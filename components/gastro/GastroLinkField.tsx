'use client'

import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { plain, shortDate } from '@/lib/gastro/calc'
import { KINDS, KIND_ORDER } from '@/lib/gastro/constants'
import { getGastroConfig, getGastroData } from '@/lib/gastro/data'
import { applyChoice, removeLink, type GastroChoice } from '@/lib/gastro/mutations'
import type { GastroConfig, GastroItem, GastroKind } from '@/lib/gastro/types'
import type { PlaceValue } from '@/lib/places'
import { supabase } from '@/lib/supabase'

const db = supabase as unknown as SupabaseClient

type SavedLink = { id: string; itemId: string; kind: GastroKind; name: string; date: string }

/**
 * Relación de un gasto con Gastro, vista desde Finance. Nada se guarda hasta que se guarda el gasto:
 * entonces el formulario llama a `persist`. Si la persona no usa Gastro, `enabled` es false y no se enseña nada.
 */
export function useGastroLink(idFamily: string, idUser: string, idTransaction: string | null, active: boolean) {
  const [config, setConfig] = useState<GastroConfig | null>(null)
  const [items, setItems] = useState<GastroItem[]>([])
  const [saved, setSaved] = useState<SavedLink[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [choice, setChoice] = useState<GastroChoice | null>(null)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    ;(async () => {
      if (!(await getGastroConfig(db, idUser))) return
      const data = await getGastroData(db, idUser, idFamily)
      if (cancelled) return
      setConfig(data.config)
      setItems(data.items)
      if (!idTransaction) return
      setSaved(
        data.items.flatMap((item) =>
          [...item.entries, ...item.purchases].flatMap((parent) =>
            parent.links.filter((link) => link.expense.id === idTransaction).map((link) => ({ id: link.id, itemId: item.id, kind: item.kind, name: item.name, date: parent.date })),
          ),
        ),
      )
    })().catch(() => {
      // Sin las tablas de Gastro (o sin conexión) el gasto funciona como siempre
    })
    return () => {
      cancelled = true
    }
  }, [idFamily, idUser, idTransaction, active])

  return {
    enabled: active && config !== null,
    cellar: Boolean(config?.cellar),
    items,
    saved: saved.filter((link) => !removed.includes(link.id)),
    remove: (id: string) => setRemoved((previous) => [...previous, id]),
    choice,
    setChoice,
    async persist(transaction: { id: string; date: string; amount: number; place: PlaceValue | null }) {
      if (!config) return
      for (const id of removed) await removeLink(id)
      setRemoved([])
      setSaved((previous) => previous.filter((link) => !removed.includes(link.id)))
      if (!choice) return
      const { place } = transaction
      await applyChoice(config, choice, {
        ...transaction,
        place: place ? { address: place.address ?? null, latitude: place.latitude, longitude: place.longitude, placeId: place.placeId ?? null } : null,
      })
      setChoice(null)
    },
  }
}

const FULL: Record<GastroKind, string> = {
  restaurant: 'El importe entero es de esta visita',
  recipe: 'El importe entero es de este plato',
  wine: 'El importe entero es de este vino',
}
const inputClass = 'block w-full min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 text-base text-gray-900 shadow-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500'
const pillClass = (active: boolean) =>
  `min-h-[44px] rounded-full border px-4 text-sm font-medium ${active ? 'border-[#5A1620] bg-[#5A1620] text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'}`

export function GastroLinkField({ gastro, placeName, disabled = false }: { gastro: ReturnType<typeof useGastroLink>; placeName?: string | null; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  if (!gastro.enabled) return null
  const { choice, saved } = gastro

  return (
    <div className="space-y-2">
      <p className="block text-sm font-semibold text-gray-700">
        Gastro <span className="font-normal text-gray-500">(opcional)</span>
      </p>
      {saved.map((link) => (
        <Chosen key={link.id} title={link.name} detail={`${KINDS[link.kind].one}, ${shortDate(link.date)}`} href={`/mybrain/gastro?ficha=${link.itemId}`} disabled={disabled} onRemove={() => gastro.remove(link.id)} />
      ))}
      {choice && !open && <Chosen title={choice.name} detail={describe(choice)} disabled={disabled} onRemove={() => gastro.setChoice(null)} />}
      {open ? (
        <Picker
          items={gastro.items}
          cellar={gastro.cellar}
          placeName={placeName ?? ''}
          onCancel={() => setOpen(false)}
          onChoose={(next) => {
            gastro.setChoice(next)
            setOpen(false)
          }}
        />
      ) : (
        !choice && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen(true)}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {saved.length ? 'Relacionar con otra ficha' : 'Relacionar con una receta, un vino o un restaurante'}
          </button>
        )
      )}
    </div>
  )
}

function describe(choice: GastroChoice): string {
  const kind = `${KINDS[choice.kind].one}${choice.itemId ? '' : ' nuevo'}`.replace('receta nuevo', 'receta nueva')
  if (choice.target === 'new') return `${kind}, se apunta con la fecha del gasto`
  if ('bottles' in choice.target) return `${kind}, ${choice.target.bottles === 1 ? '1 botella' : `${choice.target.bottles} botellas`} a la bodega`
  return `${kind}, ${shortDate(choice.target.date)}`
}

function Chosen({ title, detail, href, disabled, onRemove }: { title: string; detail: string; href?: string; disabled: boolean; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900">{title}</p>
        <p className="text-xs text-gray-600">{detail}</p>
      </div>
      {href && (
        <a href={href} className="inline-flex min-h-[44px] items-center text-sm font-medium text-[#5A1620] underline underline-offset-4">
          Ver
        </a>
      )}
      <button type="button" onClick={onRemove} disabled={disabled} className="min-h-[44px] rounded-lg px-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50">
        Quitar
      </button>
    </div>
  )
}

function Picker({ items, cellar, placeName, onCancel, onChoose }: { items: GastroItem[]; cellar: boolean; placeName: string; onCancel: () => void; onChoose: (choice: GastroChoice) => void }) {
  const [kind, setKind] = useState<GastroKind>('restaurant')
  const [query, setQuery] = useState(placeName)
  const [picked, setPicked] = useState<{ item: GastroItem | null; name: string } | null>(null)
  const [target, setTarget] = useState<string>('new')
  const [bottles, setBottles] = useState('1')
  const [isFull, setIsFull] = useState(true)

  const changeKind = (next: GastroKind) => {
    setKind(next)
    setQuery(next === 'restaurant' ? placeName : '')
    setPicked(null)
  }
  const pick = (item: GastroItem | null, name: string) => {
    setPicked({ item, name })
    setTarget('new')
    setIsFull(kind === 'restaurant')
  }

  const q = plain(query)
  const matches = items.filter((item) => item.kind === kind && (!q || plain(item.name).includes(q) || q.includes(plain(item.name)))).slice(0, 6)
  const exact = matches.some((item) => plain(item.name) === q)
  const count = Number(bottles)

  function confirm() {
    if (!picked) return
    const entry = picked.item?.entries.find((candidate) => candidate.id === target)
    onChoose({
      kind,
      itemId: picked.item?.id ?? null,
      name: picked.name,
      target: target === 'cellar' ? { bottles: count } : entry ? { entryId: entry.id, date: entry.date } : 'new',
      isFull,
    })
  }

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <div className="flex flex-wrap gap-2">
        {[...KIND_ORDER].reverse().map((key) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => changeKind(key)} className={pillClass(kind === key)}>
            {KINDS[key].one.replace(/^./, (letter) => letter.toUpperCase())}
          </button>
        ))}
      </div>

      {!picked ? (
        <>
          <input
            type="search"
            className={inputClass}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            placeholder="Busca o escribe un nombre nuevo"
            aria-label={`Buscar ${KINDS[kind].one}`}
          />
          <ul className="divide-y divide-gray-200">
            {matches.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => pick(item, item.name)} className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left">
                  <span className="truncate text-sm font-medium text-gray-900">{item.name}</span>
                  <span className="shrink-0 text-xs text-gray-600">{item.entries.length ? KINDS[kind].entries(item.entries.length) : 'sin probar'}</span>
                </button>
              </li>
            ))}
            {q && !exact && (
              <li>
                <button type="button" onClick={() => pick(null, query.trim())} className="min-h-[48px] w-full py-1.5 text-left text-sm font-semibold text-[#5A1620]">
                  Crear «{query.trim()}»
                </button>
              </li>
            )}
          </ul>
          {!q && matches.length === 0 && <p className="text-sm text-gray-600">Todavía no hay ninguno. Escribe el nombre para crearlo.</p>}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-semibold text-gray-900">{picked.name}</p>
            <button type="button" onClick={() => setPicked(null)} className="min-h-[44px] shrink-0 text-sm font-medium text-gray-700 underline underline-offset-4">
              Cambiar
            </button>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-gray-700">¿A qué corresponde el gasto?</span>
            <select className={inputClass} value={target} onChange={(event) => setTarget(event.target.value)}>
              <option value="new">{kind === 'restaurant' ? 'Una visita nueva, con la fecha del gasto' : 'Una vez nueva, con la fecha del gasto'}</option>
              {kind === 'wine' && cellar && <option value="cellar">Botellas para la bodega</option>}
              {picked.item?.entries.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {kind === 'restaurant' ? 'La visita' : 'La vez'} del {shortDate(entry.date)}
                </option>
              ))}
            </select>
          </label>
          {target === 'cellar' && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-gray-700">Botellas</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={bottles}
                onChange={(event) => setBottles(event.target.value.replace(/\D/g, '').slice(0, 3))}
                onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
              />
            </label>
          )}
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-gray-800">
            <input type="checkbox" checked={isFull} onChange={(event) => setIsFull(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#5A1620]" />
            {target === 'cellar' ? 'El importe entero es de estas botellas' : FULL[kind]}
          </label>
        </>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="min-h-[44px] flex-1 rounded-xl border border-gray-300 bg-white text-sm font-medium text-gray-700">
          Cancelar
        </button>
        {picked && (
          <button type="button" onClick={confirm} disabled={target === 'cellar' && count < 1} className="min-h-[44px] flex-1 rounded-xl bg-[#5A1620] text-sm font-semibold text-white disabled:opacity-50">
            Relacionar
          </button>
        )}
      </div>
    </div>
  )
}
