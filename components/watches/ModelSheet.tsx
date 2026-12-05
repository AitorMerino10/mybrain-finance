'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { WatchData, WatchModel } from '@/lib/watches/types'
import { BRAND_TYPES, WATCH_COUNTRIES as COUNTRIES, CURRENCIES, DEFAULT_COMPLICATIONS, DEFAULT_STYLES, MECHANICAL, MOVEMENTS } from '@/lib/watches/constants'
import { deleteModel, findOrCreateBrand, removeWatchPhoto, saveModel, uploadWatchPhoto } from '@/lib/watches/mutations'
import { resolveTagIds, tagNames } from '@/lib/watches/tags'
import { Field, Sheet, ToggleChip, ghostButton, inputClass, primaryButton } from './ui'
import { TagPicker } from './TagPicker'
import { PhotoInput } from './PhotoInput'
import { ListMembership } from './ListMembership'

const NEW_BRAND = '__new__'

function num(v: string) {
  const n = Number(v.replace(',', '.'))
  return v.trim() === '' || Number.isNaN(n) ? null : n
}

export function ModelSheet({
  open,
  model,
  data,
  userId,
  defaultBrandId,
  onClose,
}: {
  open: boolean
  model: WatchModel | null
  data: WatchData
  userId: string
  defaultBrandId?: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [brandId, setBrandId] = useState('')
  const [newBrand, setNewBrand] = useState('')
  const [newCountry, setNewCountry] = useState('')
  const [newType, setNewType] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [reference, setReference] = useState('')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [movement, setMovement] = useState<string | null>(null)
  const [hz, setHz] = useState('')
  const [year, setYear] = useState('')
  const [diameter, setDiameter] = useState('')
  const [complications, setComplications] = useState<string[]>([])
  const [styles, setStyles] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const [owned, setOwned] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setBrandId(model?.brandId ?? defaultBrandId ?? (data.brands.length ? '' : NEW_BRAND))
    setNewBrand('')
    setNewCountry('')
    setNewType(null)
    setName(model?.name ?? '')
    setReference(model?.reference ?? '')
    setPrice(model?.price != null ? String(model.price) : '')
    setCurrency(model?.currency ?? 'EUR')
    setMovement(model?.movement ?? null)
    setHz(model?.frequencyHz != null ? String(model.frequencyHz) : '')
    setYear(model?.year != null ? String(model.year) : '')
    setDiameter(model?.diameterMm != null ? String(model.diameterMm) : '')
    setComplications(model ? tagNames(model.tagIds, data.tags, 'complication') : [])
    setStyles(model ? tagNames(model.tagIds, data.tags, 'style') : [])
    setNote(model?.note ?? '')
    setUrl(model?.url ?? '')
    setOwned(model?.isOwned ?? false)
    setFile(null)
    setPhotoRemoved(false)
    setError(null)
  }, [open, model, data.tags, data.brands, defaultBrandId])

  const opts = (kind: 'style' | 'complication', defaults: string[]) =>
    Array.from(new Set([...defaults, ...data.tags.filter((t) => t.kind === kind).map((t) => t.name)]))

  async function handleSave() {
    if (!name.trim()) return setError('Pon al menos el nombre del modelo')
    if (!brandId) return setError('Elige la marca o créala')
    if (brandId === NEW_BRAND && !newBrand.trim()) return setError('Escribe la marca')
    setSaving(true)
    setError(null)
    try {
      const resolvedBrandId =
        brandId === NEW_BRAND
          ? (await findOrCreateBrand({ name: newBrand, countryCode: newCountry || null, type: newType, priceTier: null, note: null, url: null })).id
          : brandId
      let photoPath: string | null | undefined = undefined
      if (file) photoPath = await uploadWatchPhoto(userId, file)
      else if (photoRemoved) photoPath = null
      const tagIds = [
        ...(await resolveTagIds('complication', complications, data.tags)),
        ...(await resolveTagIds('style', styles, data.tags)),
      ]
      await saveModel(
        model?.id ?? null,
        {
          brandId: resolvedBrandId,
          name,
          reference,
          price: num(price),
          currency,
          movement,
          frequencyHz: movement && MECHANICAL.has(movement) ? num(hz) : null,
          year: num(year),
          diameterMm: num(diameter),
          note,
          url,
          isOwned: owned,
          photoPath,
        },
        tagIds,
      )
      if (model?.photoPath && photoPath !== undefined) await removeWatchPhoto(model.photoPath)
      router.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!model || !window.confirm(`¿Borrar ${model.name}?`)) return
    setSaving(true)
    try {
      await deleteModel(model.id)
      if (model.photoPath) await removeWatchPhoto(model.photoPath)
      router.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo borrar')
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={model ? `${data.brands.find((b) => b.id === model.brandId)?.name ?? ''} ${model.name}`.trim() : 'Nuevo modelo'}
    >
      <div className="flex flex-col gap-5 pt-2">
        <PhotoInput currentUrl={model?.photoUrl ?? null} file={file} removed={photoRemoved} onFile={setFile} onRemove={() => setPhotoRemoved(true)} />
        <Field label="Marca">
          <select className={inputClass} value={brandId} onChange={(e) => setBrandId(e.target.value)}>
            {!model && <option value="">Elige la marca…</option>}
            {data.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value={NEW_BRAND}>+ Marca nueva…</option>
          </select>
        </Field>
        {brandId === NEW_BRAND && (
          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-[rgba(31,36,24,0.35)] p-3">
            <span className="text-[11px] uppercase tracking-[0.06em] text-[#555B4A]">Alta rápida de marca</span>
            <input className={inputClass} value={newBrand} onChange={(e) => setNewBrand(e.target.value)} placeholder="Nombre de la marca" aria-label="Nombre de la marca nueva" />
            <select className={inputClass} value={newCountry} onChange={(e) => setNewCountry(e.target.value)} aria-label="País de la marca">
              <option value="">País (opcional)</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              {BRAND_TYPES.map((t) => (
                <ToggleChip key={t.value} active={newType === t.value} onClick={() => setNewType(newType === t.value ? null : t.value)}>
                  {t.label}
                </ToggleChip>
              ))}
            </div>
          </div>
        )}
        <Field label="Modelo">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Tangente 38" />
        </Field>
        <button
          type="button"
          onClick={() => setOwned(!owned)}
          aria-pressed={owned}
          className={`flex h-12 items-center justify-between rounded-lg border px-4 text-[15px] ${
            owned ? 'border-[#3F4E2C] bg-[#3F4E2C] text-[#F4F1E8]' : 'border-[rgba(31,36,24,0.22)] bg-[#F4F1E8]'
          }`}
        >
          <span className="font-semibold">Lo tengo</span>
          <span>{owned ? 'Sí' : 'No'}</span>
        </button>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Field label="Precio">
            <input className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="990" />
          </Field>
          <Field label="Moneda">
            <select className={`${inputClass} !w-24`} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Movimiento">
          <div className="flex flex-wrap gap-2">
            {MOVEMENTS.map((m) => (
              <ToggleChip key={m.value} active={movement === m.value} onClick={() => setMovement(movement === m.value ? null : m.value)}>
                {m.label}
              </ToggleChip>
            ))}
          </div>
        </Field>
        <Field label="Complicaciones">
          <TagPicker options={opts('complication', DEFAULT_COMPLICATIONS)} selected={complications} onChange={setComplications} />
        </Field>
        <Field label="Estilos">
          <TagPicker options={opts('style', DEFAULT_STYLES)} selected={styles} onChange={setStyles} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Año">
            <input className={inputClass} value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" />
          </Field>
          <Field label="Diámetro mm">
            <input className={inputClass} value={diameter} onChange={(e) => setDiameter(e.target.value)} inputMode="decimal" />
          </Field>
          <Field label="Referencia">
            <input className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        </div>
        <Field label="Lo que lo hace especial">
          <textarea className={`${inputClass} !h-24 py-2`} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Field label="Web">
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" />
        </Field>
        {model && (
          <Field label="Listas">
            <ListMembership lists={data.lists} target={{ modelId: model.id }} />
          </Field>
        )}
        {error && <p className="text-sm text-[#9A3F12]">{error}</p>}
        <div className="flex items-center justify-between gap-3 pb-2">
          {model ? (
            <button type="button" className={ghostButton} onClick={handleDelete} disabled={saving}>
              Borrar
            </button>
          ) : (
            <span />
          )}
          <button type="button" className={primaryButton} onClick={handleSave} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
