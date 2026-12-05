'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { WatchCaptureProposal, WatchData } from '@/lib/watches/types'
import {
  BRAND_TYPES,
  CURRENCIES,
  DEFAULT_COMPLICATIONS,
  DEFAULT_STYLES,
  MOVEMENTS,
  WATCH_COUNTRIES,
  formatPrice,
  priceInEur,
  tierForPrice,
} from '@/lib/watches/constants'
import { addToList, findOrCreateBrand, removeWatchPhoto, saveBrand, saveModel, uploadWatchPhoto } from '@/lib/watches/mutations'
import { resolveTagIds } from '@/lib/watches/tags'
import { Field, Sheet, ToggleChip, inputClass, primaryButton, ghostButton } from './ui'
import { TagPicker } from './TagPicker'
import { PhotoInput } from './PhotoInput'

function num(v: string) {
  const n = Number(v.replace(',', '.'))
  return v.trim() === '' || Number.isNaN(n) ? null : n
}

export function CaptureSheet({
  open,
  data,
  userId,
  onClose,
  onManual,
}: {
  open: boolean
  data: WatchData
  userId: string
  onClose: () => void
  onManual: () => void
}) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [step, setStep] = useState<'write' | 'review'>('write')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [reference, setReference] = useState('')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [movement, setMovement] = useState<string | null>(null)
  const [hz, setHz] = useState<number | null>(null)
  const [year, setYear] = useState('')
  const [diameter, setDiameter] = useState('')
  const [complications, setComplications] = useState<string[]>([])
  const [styles, setStyles] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [modelUrl, setModelUrl] = useState('')
  const [owned, setOwned] = useState(false)
  const [country, setCountry] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [priceTier, setPriceTier] = useState<string | null>(null)
  const [brandNote, setBrandNote] = useState('')
  const [brandUrl, setBrandUrl] = useState('')
  const [listId, setListId] = useState<string | null>(null)
  // Foto: la que trajo el enlace (ya subida) o la que elijas tú.
  const [linkPhoto, setLinkPhoto] = useState<{ path: string; url: string | null } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)

  useEffect(() => {
    if (!open) return
    setText('')
    setStep('write')
    setError(null)
    setListId(null)
  }, [open])

  const existing = data.brands.find((b) => b.name.toLowerCase() === brand.trim().toLowerCase()) ?? null

  function fill(p: Partial<WatchCaptureProposal>) {
    setBrand(p.brand ?? '')
    setModel(p.model ?? '')
    setReference(p.reference ?? '')
    setPrice(p.price != null ? String(p.price) : '')
    setCurrency(p.currency ?? 'EUR')
    setMovement(p.movement ?? null)
    setHz(p.frequencyHz ?? null)
    setYear(p.year != null ? String(p.year) : '')
    setDiameter(p.diameterMm != null ? String(p.diameterMm) : '')
    setComplications(p.complications ?? [])
    setStyles(p.styles ?? [])
    setNote(p.note ?? '')
    setModelUrl(p.modelUrl ?? '')
    setOwned(false)
    setCountry(p.countryCode ?? '')
    setType(p.brandType ?? null)
    setPriceTier(p.priceTier ?? null)
    setBrandNote(p.brandNote ?? '')
    setBrandUrl(p.brandUrl ?? '')
    setLinkPhoto(p.photoPath ? { path: p.photoPath, url: p.photoUrl ?? null } : null)
    setFile(null)
    setPhotoRemoved(false)
    setStep('review')
  }

  async function discardLinkPhoto() {
    if (linkPhoto) await removeWatchPhoto(linkPhoto.path).catch(() => undefined)
  }

  async function close() {
    if (step === 'review') await discardLinkPhoto()
    onClose()
  }

  async function analyse() {
    if (!text.trim()) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/mybrain/relojes/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.proposal) throw new Error(json.error || 'No se pudo analizar')
      fill(json.proposal)
    } catch {
      fill({ brand: /^https?:\/\//i.test(text.trim()) ? '' : text.trim() })
      setError('No he podido rellenarlo; revisa los campos a mano.')
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!brand.trim()) return setError('Falta la marca')
    setBusy(true)
    setError(null)
    try {
      const priceNum = num(price)
      const styleIds = await resolveTagIds('style', styles, data.tags)
      let brandId: string
      if (existing) {
        brandId = existing.id
        // Completa la marca con lo que falte, sin pisar lo que ya tenías.
        const patch = {
          name: existing.name,
          countryCode: existing.countryCode ?? (country || null),
          type: existing.type ?? type,
          priceTier: existing.priceTier ?? priceTier,
          note: existing.note ?? (brandNote || null),
          url: existing.url ?? (brandUrl || null),
        }
        if (JSON.stringify(patch) !== JSON.stringify({ name: existing.name, countryCode: existing.countryCode, type: existing.type, priceTier: existing.priceTier, note: existing.note, url: existing.url })) {
          await saveBrand(existing.id, patch, existing.tagIds)
        }
      } else {
        brandId = (
          await findOrCreateBrand({
            name: brand,
            countryCode: country || null,
            type,
            priceTier: priceTier ?? (model.trim() ? tierForPrice(priceNum, currency) : null),
            note: brandNote || (model.trim() ? null : note || null),
            url: brandUrl || null,
          })
        ).id
        if (!model.trim() && styleIds.length) {
          await saveBrand(
            brandId,
            { name: brand, countryCode: country || null, type, priceTier, note: brandNote || note || null, url: brandUrl || null },
            styleIds,
          )
        }
      }

      let modelId: string | null = null
      if (model.trim()) {
        let photoPath: string | null = null
        if (file) {
          photoPath = await uploadWatchPhoto(userId, file)
          await discardLinkPhoto()
        } else if (linkPhoto && !photoRemoved) {
          photoPath = linkPhoto.path
        } else {
          await discardLinkPhoto()
        }
        const tagIds = [...(await resolveTagIds('complication', complications, data.tags)), ...styleIds]
        modelId = await saveModel(
          null,
          {
            brandId,
            name: model,
            reference: reference || null,
            price: priceNum,
            currency,
            movement,
            frequencyHz: hz,
            year: num(year),
            diameterMm: num(diameter),
            note: note || null,
            url: modelUrl || null,
            isOwned: owned,
            photoPath,
          },
          tagIds,
        )
      } else {
        await discardLinkPhoto()
      }

      if (listId) {
        const list = data.lists.find((l) => l.id === listId)
        const target = modelId ? { modelId } : { brandId }
        const already = list?.items.some((i) => (modelId ? i.modelId === modelId : i.brandId === brandId))
        if (list && !already) await addToList(list.id, target, list.items.length)
      }
      router.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setBusy(false)
    }
  }

  const opts = (kind: 'style' | 'complication', defaults: string[]) =>
    Array.from(new Set([...defaults, ...data.tags.filter((t) => t.kind === kind).map((t) => t.name)]))
  const priceNum = num(price)
  const isLink = /^https?:\/\//i.test(text.trim())

  return (
    <Sheet open={open} onClose={close} title="Apuntar">
      {step === 'write' ? (
        <div className="flex flex-col gap-3 pt-2">
          <textarea
            autoFocus
            className={`${inputClass} !h-24 py-2 !border-[#3F4E2C]`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                analyse()
              }
            }}
            placeholder="Ej. Kiwame Tokyo Kubo 630 dólares, o pega el enlace de la web del reloj"
            aria-label="Qué has visto o enlace"
          />
          <p className="text-xs text-[#555B4A]">
            Escribe lo que has visto o pega un enlace. La IA rellena todo lo que pueda (especificaciones, precio, marca y, con un enlace, la foto) y tú lo revisas antes de guardar.
          </p>
          <button type="button" className={primaryButton} onClick={analyse} disabled={busy || !text.trim()}>
            {busy ? (isLink ? 'Leyendo la web…' : 'Rellenando…') : 'Rellenar con IA'}
          </button>
          <button type="button" className={ghostButton} onClick={onManual} disabled={busy}>
            Prefiero hacerlo a mano
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pt-2">
          <Field label="Marca" hint={brand.trim() ? (existing ? 'Ya la tienes guardada' : 'Marca nueva: se creará') : undefined}>
            <input className={inputClass} value={brand} onChange={(e) => setBrand(e.target.value)} />
          </Field>
          <Field label="Modelo (vacío si solo es la marca)">
            <input className={inputClass} value={model} onChange={(e) => setModel(e.target.value)} />
          </Field>

          {model.trim() && (
            <>
              <PhotoInput
                currentUrl={linkPhoto?.url ?? null}
                file={file}
                removed={photoRemoved}
                onFile={setFile}
                onRemove={() => setPhotoRemoved(true)}
              />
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
                <Field
                  label="Precio"
                  hint={currency !== 'EUR' && priceInEur(priceNum, currency) != null ? `≈ ${formatPrice(Math.round(priceInEur(priceNum, currency) ?? 0), 'EUR')}` : undefined}
                >
                  <input className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
                </Field>
                <Field label="Moneda">
                  <select className={`${inputClass} !w-24`} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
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
              <div className="grid grid-cols-3 gap-2">
                <Field label="Diámetro mm">
                  <input className={inputClass} value={diameter} onChange={(e) => setDiameter(e.target.value)} inputMode="decimal" />
                </Field>
                <Field label="Año">
                  <input className={inputClass} value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" />
                </Field>
                <Field label="Referencia">
                  <input className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} />
                </Field>
              </div>
              <Field label="Complicaciones">
                <TagPicker options={opts('complication', DEFAULT_COMPLICATIONS)} selected={complications} onChange={setComplications} />
              </Field>
            </>
          )}
          <Field label="Estilos">
            <TagPicker options={opts('style', DEFAULT_STYLES)} selected={styles} onChange={setStyles} />
          </Field>
          <Field label={model.trim() ? 'Lo que lo hace especial' : 'Nota'}>
            <textarea className={`${inputClass} !h-20 py-2`} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {model.trim() && (
            <Field label="Web del modelo">
              <input className={inputClass} value={modelUrl} onChange={(e) => setModelUrl(e.target.value)} inputMode="url" placeholder="https://…" />
            </Field>
          )}

          {!existing && brand.trim() && (
            <section className="flex flex-col gap-3 rounded-lg border border-dashed border-[rgba(31,36,24,0.35)] p-3">
              <span className="text-[11px] uppercase tracking-[0.06em] text-[#555B4A]">Marca nueva: {brand}</span>
              <select className={inputClass} value={country} onChange={(e) => setCountry(e.target.value)} aria-label="País de la marca">
                <option value="">Sin país</option>
                {[...WATCH_COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                {BRAND_TYPES.map((t) => (
                  <ToggleChip key={t.value} active={type === t.value} onClick={() => setType(type === t.value ? null : t.value)}>
                    {t.label}
                  </ToggleChip>
                ))}
              </div>
              <textarea
                className={`${inputClass} !h-16 py-2`}
                value={brandNote}
                onChange={(e) => setBrandNote(e.target.value)}
                placeholder="Lo que hace especial a la marca"
                aria-label="Nota de la marca"
              />
              <input className={inputClass} value={brandUrl} onChange={(e) => setBrandUrl(e.target.value)} inputMode="url" placeholder="Web de la marca" aria-label="Web de la marca" />
            </section>
          )}

          {data.lists.length > 0 && (
            <Field label="Añadir a una lista (opcional)">
              <div className="flex flex-wrap gap-2">
                <ToggleChip active={!listId} onClick={() => setListId(null)}>
                  Ninguna
                </ToggleChip>
                {data.lists.map((l) => (
                  <ToggleChip key={l.id} active={listId === l.id} onClick={() => setListId(l.id)}>
                    {l.name}
                  </ToggleChip>
                ))}
              </div>
            </Field>
          )}
          {error && <p className="text-sm text-[#9A3F12]">{error}</p>}
          <div className="flex justify-between gap-2 pb-2">
            <button
              type="button"
              className={ghostButton}
              onClick={async () => {
                await discardLinkPhoto()
                setStep('write')
              }}
            >
              Atrás
            </button>
            <button type="button" className={primaryButton} onClick={save} disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
