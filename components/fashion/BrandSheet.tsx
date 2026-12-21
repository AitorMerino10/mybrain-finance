'use client'

import { useEffect, useState } from 'react'
import { PRICE_TIERS, cleanUrl, countryLabel, nameKey } from '@/lib/fashion/constants'
import { createCategories, deleteBrand, saveBrand } from '@/lib/fashion/mutations'
import type { BrandProposal, FashionBrand, FashionCategory, FashionData, FashionStore, PriceTier, StoreInput } from '@/lib/fashion/types'
import { withTimeout } from '@/lib/watches/mutations'
import { StoreSearch } from './StoreSearch'
import { shortUrl } from './BrandCard'
import { CategoryTag, ErrorText, Group, Pill, PinIcon, PriceTag, Sheet, inputClass, primaryButton, softButton } from './ui'
import { useReload } from './useFashionData'

/** `storeId`: la tienda que se ha tocado en el mapa, para enseñarla la primera. */
export type BrandTarget = { id: string | null; storeId?: string }

export function storeMapsUrl(brandName: string, s: Pick<FashionStore, 'address' | 'city'>) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([brandName, s.address, s.city].filter(Boolean).join(', '))}`
}

export function BrandSheet({
  target,
  data,
  readOnly = false,
  onClose,
}: {
  target: BrandTarget | null
  data: FashionData
  readOnly?: boolean
  onClose: () => void
}) {
  const brand = target?.id ? data.brands.find((b) => b.id === target.id) ?? null : null
  const [editing, setEditing] = useState(false)

  useEffect(() => setEditing(false), [target])

  if (!target || (target.id && !brand)) return null
  if (brand && !editing) {
    return (
      <Sheet open onClose={onClose} title={brand.name}>
        <BrandDetail brand={brand} data={data} storeId={target.storeId} onEdit={readOnly ? undefined : () => setEditing(true)} />
      </Sheet>
    )
  }
  return (
    <Sheet open onClose={onClose} title={brand ? 'Editar marca' : 'Nueva marca'}>
      <BrandForm key={brand?.id ?? 'new'} brand={brand} data={data} onClose={onClose} />
    </Sheet>
  )
}

function StoreLink({ brandName, store }: { brandName: string; store: FashionStore }) {
  return (
    <a href={storeMapsUrl(brandName, store)} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 px-4 py-3 hover:bg-[#FBF5EC]">
      <PinIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#CF6D2B]" />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px]">
          {store.city}
          {store.countryCode !== 'ES' && ` (${countryLabel(store.countryCode)})`}
        </span>
        <span className="block text-[14px] text-[#6F5F50]">{[store.address ?? 'Dirección por completar', store.note].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="shrink-0 pt-0.5 text-[14px] text-[#A9470F] underline underline-offset-4">Cómo llegar</span>
    </a>
  )
}

const listClass = 'flex flex-col divide-y divide-[#EFE6DA] overflow-hidden rounded-xl bg-white ring-1 ring-[#EFE6DA]'

/** Ficha completa. Las tiendas van al final porque hay marcas con muchas y taparían el resto. */
function BrandDetail({ brand, data, storeId, onEdit }: { brand: FashionBrand; data: FashionData; storeId?: string; onEdit?: () => void }) {
  const url = cleanUrl(brand.url)
  const tapped = brand.stores.find((s) => s.id === storeId)
  const others = brand.stores.filter((s) => s !== tapped)
  const categories = data.categories.filter((c) => brand.categoryIds.includes(c.id))
  const missing = 'text-[15px] text-[#6F5F50]'
  return (
    <div className="flex flex-col gap-5 pb-2 pt-1">
      {tapped && (
        <Group title="Esta tienda">
          <div className={listClass}>
            <StoreLink brandName={brand.name} store={tapped} />
          </div>
        </Group>
      )}
      <Group title="Categorías y precio">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((c) => (
            <CategoryTag key={c.id} name={c.name} />
          ))}
          <PriceTag tiers={brand.priceTiers} />
          {categories.length === 0 && <span className={missing}>Sin categoría.</span>}
          {brand.priceTiers.length === 0 && <span className={missing}>Sin precio.</span>}
        </div>
      </Group>
      <Group title="Comentario">
        <p className={brand.note ? 'text-[17px] leading-relaxed' : missing}>{brand.note ?? 'Sin comentario.'}</p>
      </Group>
      <Group title="Web">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center self-start break-all text-[17px] text-[#A9470F] underline underline-offset-4">
            {shortUrl(url)}
          </a>
        ) : (
          <p className={missing}>Sin web.</p>
        )}
      </Group>
      {onEdit && (
        <button type="button" className={`${softButton} self-start`} onClick={onEdit}>
          Editar
        </button>
      )}
      {(others.length > 0 || !tapped) && (
        <Group title={tapped ? 'Otras tiendas' : brand.stores.length === 1 ? 'Tienda' : 'Tiendas'}>
          {others.length === 0 ? (
            <p className={missing}>Sin tienda física apuntada.</p>
          ) : (
            <ul className={listClass}>
              {others.map((s) => (
                <li key={s.id}>
                  <StoreLink brandName={brand.name} store={s} />
                </li>
              ))}
            </ul>
          )}
        </Group>
      )}
    </div>
  )
}

/** Crea una categoría sin salir de la marca. */
function NewCategory({ categories, onCreated }: { categories: FashionCategory[]; onCreated: (c: FashionCategory) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create() {
    if (!name.trim()) return setError('Falta el nombre de la categoría')
    if (categories.some((c) => nameKey(c.name) === nameKey(name))) return setError('Ya tienes una categoría con ese nombre')
    setBusy(true)
    setError(null)
    try {
      const order = Math.max(-1, ...categories.map((c) => c.order)) + 1
      const [category] = await withTimeout(createCategories([{ name, order }]))
      onCreated(category)
      setName('')
      setOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido crear')
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="h-11 self-start text-[15px] text-[#A9470F] underline underline-offset-4">
        Crear una categoría
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            if (!busy) create()
          }}
          maxLength={40}
          autoFocus
          placeholder="Ej. Trajes"
          aria-label="Nombre de la categoría nueva"
        />
        <button type="button" className={`${softButton} !h-12 shrink-0`} onClick={create} disabled={busy}>
          {busy ? 'Creando…' : 'Crear'}
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}

function BrandForm({
  brand,
  data,
  onClose,
}: {
  brand: FashionBrand | null
  data: FashionData
  onClose: () => void
}) {
  const reload = useReload()
  // Las creadas desde aquí se ven al momento, sin esperar a que se recarguen los datos
  const [created, setCreated] = useState<FashionCategory[]>([])
  const categories = [...data.categories, ...created.filter((c) => !data.categories.some((x) => x.id === c.id))]
  const idsOf = (names: string[]) => categories.filter((c) => names.includes(c.name)).map((c) => c.id)
  const [name, setName] = useState(brand?.name ?? '')
  const [url, setUrl] = useState(brand?.url ?? '')
  const [tiers, setTiers] = useState<PriceTier[]>(brand?.priceTiers ?? [])
  const [categoryIds, setCategoryIds] = useState<string[]>(brand?.categoryIds ?? [])
  const [note, setNote] = useState(brand?.note ?? '')
  const [stores, setStores] = useState<StoreInput[]>(brand?.stores ?? [])
  const [busy, setBusy] = useState<'fill' | 'save' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filled, setFilled] = useState(false)

  const repeated = !brand && name.trim() ? data.brands.find((b) => nameKey(b.name) === nameKey(name)) : undefined

  /** La IA lee la web y completa lo que esté vacío, sin pisar lo que ya hay. */
  async function fill() {
    if (!cleanUrl(url)) return setError('Pega primero el enlace de la web')
    setBusy('fill')
    setError(null)
    try {
      const res = await fetch('/api/mybrain/ropa/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.proposal) throw new Error(json.error || 'No he podido leer esa web. Puedes rellenarlo a mano.')
      const p = json.proposal as BrandProposal
      setName((v) => v.trim() || p.name || '')
      setTiers((v) => (v.length ? v : p.priceTiers.slice(0, 1)))
      setCategoryIds((v) => (v.length ? v : idsOf(p.categories)))
      setNote((v) => v.trim() || p.note || '')
      setStores((v) => (v.length ? v : p.stores.map((s) => ({ ...s, id: null, placeId: null, latitude: null, longitude: null, note: null }))))
      setFilled(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No he podido leer esa web.')
    } finally {
      setBusy(null)
    }
  }

  async function save() {
    if (!name.trim()) return setError('Falta el nombre de la marca')
    if (url.trim() && !cleanUrl(url)) return setError('El enlace de la web no parece correcto')
    setBusy('save')
    setError(null)
    try {
      await withTimeout(saveBrand(brand?.id ?? null, { name, url, priceTiers: tiers, categoryIds, note, stores }))
      reload()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar')
      setBusy(null)
    }
  }

  async function remove() {
    if (!brand || !window.confirm(`¿Borrar ${brand.name}?`)) return
    setBusy('save')
    try {
      await deleteBrand(brand.id)
      reload()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido borrar')
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-1">
      <Group title="Web" hint={filled ? 'Relleno con lo que pone en su web. Repásalo antes de guardar.' : 'Con el enlace puedo rellenar el resto. También vale el de Instagram, pero ese no lo puedo leer.'}>
        <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoCapitalize="none" placeholder="Pega aquí el enlace" aria-label="Enlace de la web" />
        <button type="button" className={`${softButton} self-start`} onClick={fill} disabled={busy !== null || !url.trim()}>
          {busy === 'fill' ? 'Leyendo la web…' : 'Rellenar desde la web'}
        </button>
      </Group>

      <Group title="Marca" hint={repeated ? `Ya tienes apuntada ${repeated.name}.` : undefined}>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Nombre de la marca" placeholder="Nombre" />
      </Group>

      <Group title="Categorías" hint="Puedes elegir más de una.">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Pill
              key={c.id}
              active={categoryIds.includes(c.id)}
              onClick={() => setCategoryIds(categoryIds.includes(c.id) ? categoryIds.filter((x) => x !== c.id) : [...categoryIds, c.id])}
            >
              {c.name}
            </Pill>
          ))}
        </div>
        <NewCategory
          categories={categories}
          onCreated={(c) => {
            setCreated((v) => [...v, c])
            setCategoryIds((v) => [...v, c.id])
            reload()
          }}
        />
      </Group>

      <Group title="Precio" hint={tiers.length > 1 ? 'Tiene dos apuntados. Al tocar uno se queda solo ese.' : undefined}>
        <div className="flex flex-wrap gap-2">
          {PRICE_TIERS.map((t) => (
            <Pill key={t.value} active={tiers.includes(t.value)} onClick={() => setTiers(tiers.length === 1 && tiers[0] === t.value ? [] : [t.value])}>
              {t.label}
            </Pill>
          ))}
        </div>
      </Group>

      <Group title="Tiendas físicas">
        {stores.map((s, i) => (
          <div key={s.id ?? `new-${i}`} className="flex items-center gap-3 rounded-lg bg-white py-2 pl-4 pr-2 ring-1 ring-[#EFE6DA]">
            <PinIcon className="h-5 w-5 shrink-0 text-[#CF6D2B]" />
            <span className="min-w-0 flex-1 text-[15px]">
              {s.city}
              <span className="block truncate text-[13px] text-[#6F5F50]">{s.address ?? 'Sin dirección'}</span>
            </span>
            <button
              type="button"
              onClick={() => setStores(stores.filter((_, j) => j !== i))}
              className="h-11 rounded-lg px-3 text-[14px] text-[#A9470F] hover:bg-[#FBF5EC]"
              aria-label={`Quitar la tienda de ${s.city}`}
            >
              Quitar
            </button>
          </div>
        ))}
        <StoreSearch brandName={name} onAdd={(s) => setStores((v) => [...v, s])} />
      </Group>

      <Group title="Nota">
        <textarea className={`${inputClass} !h-24 py-3`} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Nota" placeholder="Ej. El vestido celeste y rojo" />
      </Group>

      <ErrorText>{error}</ErrorText>
      <div className="flex items-center justify-between gap-3 pb-2">
        {brand ? (
          <button type="button" className="h-12 px-2 text-[15px] text-[#8A2F1C] underline underline-offset-4" onClick={remove} disabled={busy !== null}>
            Borrar marca
          </button>
        ) : (
          <span />
        )}
        <button type="button" className={primaryButton} onClick={save} disabled={busy !== null || !!repeated}>
          {busy === 'save' ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}
