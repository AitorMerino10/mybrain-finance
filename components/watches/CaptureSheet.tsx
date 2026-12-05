'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { WatchCaptureProposal, WatchData } from '@/lib/watches/types'
import { BRAND_TYPES, CURRENCIES, WATCH_COUNTRIES, formatPrice, priceInEur, tierForPrice } from '@/lib/watches/constants'
import { addToList, findOrCreateBrand, saveBrand, saveModel } from '@/lib/watches/mutations'
import { Field, Sheet, ToggleChip, inputClass, primaryButton, ghostButton } from './ui'

export function CaptureSheet({ open, data, onClose }: { open: boolean; data: WatchData; onClose: () => void }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [step, setStep] = useState<'write' | 'review'>('write')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [country, setCountry] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [movement, setMovement] = useState<string | null>(null)
  const [hz, setHz] = useState<number | null>(null)
  const [listId, setListId] = useState<string | null>(null)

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
    setPrice(p.price != null ? String(p.price) : '')
    setCurrency(p.currency ?? 'EUR')
    setCountry(p.countryCode ?? '')
    setType(p.brandType ?? null)
    setNote(p.note ?? '')
    setMovement(p.movement ?? null)
    setHz(p.frequencyHz ?? null)
    setStep('review')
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
      // Sin IA: lo rellenas tú.
      fill({ brand: text.trim() })
      setError('No he podido analizarlo; revisa los campos a mano.')
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!brand.trim()) return setError('Falta la marca')
    setBusy(true)
    setError(null)
    try {
      const priceNum = price.trim() ? Number(price.replace(',', '.')) : null
      let brandId: string
      if (existing) {
        brandId = existing.id
        // Completa la marca con lo que falte, sin pisar lo que ya tenías.
        if ((!existing.countryCode && country) || (!existing.type && type)) {
          await saveBrand(
            existing.id,
            {
              name: existing.name,
              countryCode: existing.countryCode ?? (country || null),
              type: existing.type ?? type,
              priceTier: existing.priceTier,
              note: existing.note,
              url: existing.url,
            },
            existing.tagIds,
          )
        }
      } else {
        brandId = (
          await findOrCreateBrand({
            name: brand,
            countryCode: country || null,
            type,
            priceTier: !model.trim() ? null : tierForPrice(priceNum, currency),
            note: model.trim() ? null : note || null,
            url: null,
          })
        ).id
      }
      let modelId: string | null = null
      if (model.trim()) {
        modelId = await saveModel(
          null,
          {
            brandId,
            name: model,
            reference: null,
            price: priceNum != null && !Number.isNaN(priceNum) ? priceNum : null,
            currency,
            movement,
            frequencyHz: hz,
            year: null,
            diameterMm: null,
            note: note || null,
            url: null,
            isOwned: false,
          },
          [],
        )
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

  const priceNum = price.trim() ? Number(price.replace(',', '.')) : null

  return (
    <Sheet open={open} onClose={onClose} title="Apuntar rápido">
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
            placeholder="Ej. Kiwame Tokyo Kubo 630 dólares"
            aria-label="Qué has visto"
          />
          <p className="text-xs text-[#555B4A]">Escribe o dicta lo que acabas de ver. Lo demás te lo propongo yo.</p>
          <button type="button" className={primaryButton} onClick={analyse} disabled={busy || !text.trim()}>
            {busy ? 'Analizando…' : 'Continuar'}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pt-2">
          <Field label="Marca" hint={brand.trim() ? (existing ? 'Ya la tienes guardada' : 'Marca nueva: se creará') : undefined}>
            <input className={inputClass} value={brand} onChange={(e) => setBrand(e.target.value)} />
          </Field>
          <Field label="Modelo (opcional)">
            <input className={inputClass} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Vacío si solo es la marca" />
          </Field>
          {model.trim() && (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Field label="Precio" hint={currency !== 'EUR' && priceInEur(priceNum, currency) != null ? `≈ ${formatPrice(Math.round(priceInEur(priceNum, currency) ?? 0), 'EUR')}` : undefined}>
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
          )}
          {!existing?.countryCode && (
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
          )}
          {!existing?.type && (
            <Field label="Tipo de marca">
              <div className="flex gap-2">
                {BRAND_TYPES.map((t) => (
                  <ToggleChip key={t.value} active={type === t.value} onClick={() => setType(type === t.value ? null : t.value)}>
                    {t.label}
                  </ToggleChip>
                ))}
              </div>
            </Field>
          )}
          <Field label="Nota (opcional)">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {data.lists.length > 0 && (
            <Field label="Añadir a una lista (opcional)">
              <div className="flex flex-wrap gap-2">
                <ToggleChip active={!listId} onClick={() => setListId(null)}>Ninguna</ToggleChip>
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
            <button type="button" className={ghostButton} onClick={() => setStep('write')}>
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
