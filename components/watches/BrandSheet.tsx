'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { WatchBrand, WatchData } from '@/lib/watches/types'
import { BRAND_TYPES, DEFAULT_STYLES, PRICE_TIERS, WATCH_COUNTRIES } from '@/lib/watches/constants'
import { deleteBrand, removeWatchPhoto, saveBrand, uploadWatchPhoto } from '@/lib/watches/mutations'
import { resolveTagIds, tagNames } from '@/lib/watches/tags'
import { Field, Sheet, ToggleChip, ghostButton, inputClass, primaryButton } from './ui'
import { TagPicker } from './TagPicker'
import { PhotoInput } from './PhotoInput'
import { ListMembership } from './ListMembership'

export function BrandSheet({
  open,
  brand,
  data,
  userId,
  onClose,
}: {
  open: boolean
  brand: WatchBrand | null
  data: WatchData
  userId: string
  onClose: () => void
}) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [country, setCountry] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [tier, setTier] = useState<string | null>(null)
  const [styles, setStyles] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(brand?.name ?? '')
    setCountry(brand?.countryCode ?? '')
    setType(brand?.type ?? null)
    setTier(brand?.priceTier ?? null)
    setStyles(brand ? tagNames(brand.tagIds, data.tags, 'style') : [])
    setNote(brand?.note ?? '')
    setUrl(brand?.url ?? '')
    setFile(null)
    setPhotoRemoved(false)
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
      let photoPath: string | null | undefined = undefined
      if (file) photoPath = await uploadWatchPhoto(userId, file)
      else if (photoRemoved) photoPath = null
      const tagIds = await resolveTagIds('style', styles, data.tags)
      await saveBrand(
        brand?.id ?? null,
        { name, countryCode: country || null, type, priceTier: tier, note, url, photoPath },
        tagIds,
      )
      if (brand?.photoPath && photoPath !== undefined) await removeWatchPhoto(brand.photoPath)
      router.refresh()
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
      router.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo borrar')
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={brand ? brand.name : 'Nueva marca'}>
      <div className="flex flex-col gap-5 pt-2">
        <PhotoInput
          currentUrl={brand?.photoUrl ?? null}
          file={file}
          removed={photoRemoved}
          onFile={setFile}
          onRemove={() => setPhotoRemoved(true)}
        />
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
        <Field label="Tramo de precio">
          <div className="flex flex-wrap gap-2">
            {PRICE_TIERS.map((t) => (
              <ToggleChip key={t.value} active={tier === t.value} onClick={() => setTier(tier === t.value ? null : t.value)}>
                {t.label}
              </ToggleChip>
            ))}
          </div>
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
        {brand && models.length > 0 && (
          <Field label={`Modelos (${models.length})`}>
            <ul className="flex flex-col gap-1 text-[15px]">
              {models.map((m) => (
                <li key={m.id} className="font-medium">
                  {m.name}
                </li>
              ))}
            </ul>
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
