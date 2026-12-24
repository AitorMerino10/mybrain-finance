'use client'

import { useEffect, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { WatchData, WatchModel, WatchSpecs } from '@/lib/watches/types'
import { BRAND_TYPES, WATCH_COUNTRIES as COUNTRIES, DEFAULT_COMPLICATIONS, DEFAULT_STYLES, MOVEMENTS } from '@/lib/watches/constants'
import { deleteModel, findOrCreateBrand, removeWatchPhoto, saveModel, uploadWatchPhoto, withTimeout } from '@/lib/watches/mutations'
import { resolveTagIds, tagNames } from '@/lib/watches/tags'
import { Field, MONO, Sheet, ToggleChip, ghostButton, inputClass, primaryButton } from './ui'
import { TagPicker } from './TagPicker'
import { PhotoInput } from './PhotoInput'
import { ListMembership } from './ListMembership'

const NEW_BRAND = '__new__'

type SpecKey = keyof WatchSpecs
const SPEC_FIELDS: { key: SpecKey; label: string; numeric?: boolean; unit?: string; wide?: boolean }[] = [
  { key: 'caliber', label: 'Calibre', wide: true },
  { key: 'powerReserveH', label: 'Reserva h', numeric: true, unit: 'h' },
  { key: 'waterResistanceM', label: 'Agua m', numeric: true, unit: 'm' },
  { key: 'thicknessMm', label: 'Grosor mm', numeric: true, unit: 'mm' },
  { key: 'lugWidthMm', label: 'Asas mm', numeric: true, unit: 'mm' },
  { key: 'caseMaterial', label: 'Caja', wide: true },
  { key: 'crystal', label: 'Cristal', wide: true },
]
const emptySpecs = () => Object.fromEntries(SPEC_FIELDS.map((f) => [f.key, ''])) as Record<SpecKey, string>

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
  const section = useSectionRefresh()
  const [brandId, setBrandId] = useState('')
  const [newBrand, setNewBrand] = useState('')
  const [newCountry, setNewCountry] = useState('')
  const [newType, setNewType] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [reference, setReference] = useState('')
  const [price, setPrice] = useState('')
  const [movement, setMovement] = useState<string | null>(null)
  const [year, setYear] = useState('')
  const [diameter, setDiameter] = useState('')
  const [spec, setSpec] = useState<Record<SpecKey, string>>(emptySpecs())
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
    setMovement(model?.movement ?? null)
    setYear(model?.year != null ? String(model.year) : '')
    setDiameter(model?.diameterMm != null ? String(model.diameterMm) : '')
    setSpec(
      Object.fromEntries(
        SPEC_FIELDS.map((f) => [f.key, model?.specs?.[f.key] != null ? String(model.specs[f.key]) : '']),
      ) as Record<SpecKey, string>,
    )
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
      await withTimeout(persist())
      section.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  async function persist() {
    {
      const resolvedBrandId =
        brandId === NEW_BRAND
          ? (await findOrCreateBrand(userId, { name: newBrand, countryCode: newCountry || null, type: newType, minPrice: null, note: null, url: null })).id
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
          currency: 'EUR',
          movement,
          // La frecuencia ya no se edita: se conserva la que hubiera.
          frequencyHz: model?.frequencyHz ?? null,
          year: num(year),
          diameterMm: num(diameter),
          specs: Object.fromEntries(
            SPEC_FIELDS.map((f) => [f.key, f.numeric ? num(spec[f.key]) : spec[f.key].trim() || null]),
          ) as WatchSpecs,
          priceEdited: !!model && num(price) !== (model.price != null ? Number(model.price) : null),
          note,
          url,
          isOwned: owned,
          photoPath,
        },
        tagIds,
      )
      // La foto vieja se borra sin esperar: si tarda, no bloquea el guardado.
      if (model?.photoPath && photoPath !== undefined) void removeWatchPhoto(model.photoPath).catch(() => {})
    }
  }

  async function handleDelete() {
    if (!model || !window.confirm(`¿Borrar ${model.name}?`)) return
    setSaving(true)
    try {
      await deleteModel(model.id)
      if (model.photoPath) await removeWatchPhoto(model.photoPath)
      section.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo borrar')
    } finally {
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
          <div className="flex flex-col gap-3 rounded-lg border border-dashed border-[rgba(27,42,34,0.35)] p-3">
            <span className="text-[11px] uppercase tracking-[0.06em] text-[#56645A]">Alta rápida de marca</span>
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
            owned ? 'border-[#183A2B] bg-[#183A2B] text-[#FBF8F1]' : 'border-[rgba(27,42,34,0.22)] bg-[#FBF8F1]'
          }`}
        >
          <span className="font-semibold">Lo tengo</span>
          <span>{owned ? 'Sí' : 'No'}</span>
        </button>
        <Field label="Precio (€)">
          <input className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="990" />
          {model?.priceSource && model.price != null && String(model.price) === price && (
            <p className="mt-1.5 text-[12px] leading-snug text-[#56645A]">
              {model.priceSource}
              {model.priceCheckedAt && ` · ${new Date(model.priceCheckedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}`}
            </p>
          )}
        </Field>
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
        <details className="group rounded-lg border border-[rgba(27,42,34,0.16)] px-3 py-2" open={SPEC_FIELDS.some((f) => spec[f.key])}>
          <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-[11px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: MONO }}>
            Ficha técnica
            <span className="transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="grid grid-cols-2 gap-2 pb-1 pt-2">
            {SPEC_FIELDS.map((f) => (
              <div key={f.key} className={f.wide ? 'col-span-2' : ''}>
                <Field label={f.label}>
                  <input
                    className={inputClass}
                    value={spec[f.key]}
                    onChange={(e) => setSpec({ ...spec, [f.key]: e.target.value })}
                    inputMode={f.numeric ? 'decimal' : undefined}
                  />
                </Field>
              </div>
            ))}
          </div>
        </details>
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
