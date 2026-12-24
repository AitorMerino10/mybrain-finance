'use client'

import { useEffect, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { WatchBrand, WatchData } from '@/lib/watches/types'
import { BRAND_TYPES, DEFAULT_STYLES, WATCH_COUNTRIES } from '@/lib/watches/constants'
import { deleteBrand, removeWatchPhoto, saveBrand, withTimeout } from '@/lib/watches/mutations'
import { resolveTagIds, tagNames } from '@/lib/watches/tags'
import { Field, MONO, Sheet, ToggleChip, ghostButton, inputClass, primaryButton } from './ui'
import { ModelRowContent } from './ModelRow'
import { TagPicker } from './TagPicker'
import { ListMembership } from './ListMembership'

export function BrandSheet({
  open,
  brand,
  data,
  onClose,
  onOpenModel,
  onNewModel,
}: {
  open: boolean
  brand: WatchBrand | null
  data: WatchData
  userId: string
  onClose: () => void
  onOpenModel?: (id: string) => void
  onNewModel?: (brandId: string) => void
}) {
  const section = useSectionRefresh()
  const [name, setName] = useState('')
  const [country, setCountry] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [minPrice, setMinPrice] = useState('')
  const [styles, setStyles] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(brand?.name ?? '')
    setCountry(brand?.countryCode ?? '')
    setType(brand?.type ?? null)
    setMinPrice(brand?.minPrice != null ? String(brand.minPrice) : '')
    setStyles(brand ? tagNames(brand.tagIds, data.tags, 'style') : [])
    setNote(brand?.note ?? '')
    setUrl(brand?.url ?? '')
    setError(null)
  }, [open, brand, data.tags])

  const styleOptions = Array.from(new Set([...DEFAULT_STYLES, ...data.tags.filter((t) => t.kind === 'style').map((t) => t.name)]))
  const models = brand ? data.models.filter((m) => m.brandId === brand.id) : []

  async function handleSave() {
    if (!name.trim()) {
      setError('Pon al menos el nombre')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const n = Number(minPrice.replace(/\./g, '').replace(',', '.'))
      await withTimeout(
        (async () => {
          const tagIds = await resolveTagIds('style', styles, data.tags)
          await saveBrand(
            brand?.id ?? null,
            { name, countryCode: country || null, type, minPrice: minPrice.trim() && !Number.isNaN(n) ? n : null, note, url },
            tagIds,
          )
        })(),
      )
      section.refresh()
      onClose()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se pudo guardar'
      setError(msg.includes('ux_watch_brand_user_name') ? 'Ya tienes una marca con ese nombre' : msg)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!brand) return
    const extra = models.length ? ` y sus ${models.length} modelos` : ''
    if (!window.confirm(`¿Borrar ${brand.name}${extra}?`)) return
    setSaving(true)
    try {
      await deleteBrand(brand.id)
      if (brand.photoPath) await removeWatchPhoto(brand.photoPath)
      section.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo borrar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={brand ? brand.name : 'Nueva marca'}>
      <div className="flex flex-col gap-5 pt-2">
        {brand && (
          <section className="flex flex-col gap-2">
            <span className="text-[11px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: MONO }}>
              Modelos ({models.length})
            </span>
            {models.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onOpenModel?.(m.id)}
                className="flex items-center gap-3 rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] p-2 pr-3 hover:bg-[#F1EBDD]"
              >
                <ModelRowContent model={m} data={data} showBrand={false} />
              </button>
            ))}
            {onNewModel && (
              <button type="button" className={ghostButton} onClick={() => onNewModel(brand.id)}>
                + Añadir un modelo de {brand.name}
              </button>
            )}
          </section>
        )}
        <Field label="Nombre">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Nomos" />
        </Field>
        <Field label="País">
          <select className={inputClass} value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">Sin país</option>
            {[...WATCH_COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tipo">
          <div className="flex gap-2">
            {BRAND_TYPES.map((t) => (
              <ToggleChip key={t.value} active={type === t.value} onClick={() => setType(type === t.value ? null : t.value)}>
                {t.label}
              </ToggleChip>
            ))}
          </div>
        </Field>
        <Field label="Precio mínimo (€)">
          <input className={inputClass} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} inputMode="decimal" placeholder="Ej. 450" />
        </Field>
        <Field label="Estilos">
          <TagPicker options={styleOptions} selected={styles} onChange={setStyles} />
        </Field>
        <Field label="Lo que la hace especial">
          <textarea
            className={`${inputClass} !h-24 py-2`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ej. Primeros relojes alemanes de aviador"
          />
        </Field>
        <Field label="Web">
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" />
        </Field>
        {brand && (
          <Field label="Listas">
            <ListMembership lists={data.lists} target={{ brandId: brand.id }} />
          </Field>
        )}
        {error && <p className="text-sm text-[#9A3F12]">{error}</p>}
        <div className="flex items-center justify-between gap-3 pb-2">
          {brand ? (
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
