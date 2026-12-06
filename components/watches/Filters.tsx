'use client'

import { useState } from 'react'
import type { WatchBrand, WatchData, WatchModel } from '@/lib/watches/types'
import { BRAND_TYPES, MOVEMENTS, countryName } from '@/lib/watches/constants'
import { MONO, ToggleChip } from './ui'

type Option = { value: string; label: string }
export type FilterGroup =
  | { kind: 'chips'; key: string; label: string; options: Option[] }
  | { kind: 'range'; key: string; label: string; unit: string }

export type FilterValues = Record<string, string[] | { min: string; max: string }>

const toNum = (v: string) => {
  const t = v.trim()
  // "1.500" son mil quinientos; "36,5" o "36.5" son decimales.
  const n = Number(/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t.replace(',', '.'))
  return v.trim() === '' || Number.isNaN(n) ? null : n
}

/** Cuántos grupos tienen algo marcado */
export function activeCount(values: FilterValues) {
  return Object.values(values).filter((v) => (Array.isArray(v) ? v.length > 0 : toNum(v.min) != null || toNum(v.max) != null)).length
}

/** Dentro de un grupo vale cualquiera de las opciones; entre grupos tienen que cumplirse todos. */
function chipsOk(values: FilterValues, key: string, itemValues: (string | null | undefined)[]) {
  const sel = values[key]
  if (!Array.isArray(sel) || sel.length === 0) return true
  return itemValues.some((v) => v != null && sel.includes(v))
}

function rangeOk(values: FilterValues, key: string, n: number | null | undefined) {
  const r = values[key]
  if (!r || Array.isArray(r)) return true
  const min = toNum(r.min)
  const max = toNum(r.max)
  if (min == null && max == null) return true
  if (n == null) return false
  return (min == null || n >= min) && (max == null || n <= max)
}

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label, 'es')

function countryOptions(codes: (string | null)[]) {
  return Array.from(new Set(codes.filter((c): c is string => !!c)))
    .map((c) => ({ value: c, label: countryName(c) ?? c }))
    .sort(byLabel)
}

function tagOptions(data: WatchData, kind: 'style' | 'complication', used: string[]) {
  const set = new Set(used)
  return data.tags.filter((t) => t.kind === kind && set.has(t.id)).map((t) => ({ value: t.id, label: t.name })).sort(byLabel)
}

// ── Marcas ─────────────────────────────────────────────────────────────

export function brandFilterGroups(data: WatchData): FilterGroup[] {
  return [
    { kind: 'chips', key: 'type', label: 'Tipo', options: BRAND_TYPES.map((t) => ({ value: t.value, label: t.label })) },
    { kind: 'chips', key: 'country', label: 'País', options: countryOptions(data.brands.map((b) => b.countryCode)) },
    { kind: 'range', key: 'minPrice', label: 'Precio mínimo', unit: '€' },
    { kind: 'chips', key: 'style', label: 'Estilo', options: tagOptions(data, 'style', data.brands.flatMap((b) => b.tagIds)) },
    {
      kind: 'chips',
      key: 'models',
      label: 'Modelos',
      options: [
        { value: 'with', label: 'Con modelos' },
        { value: 'without', label: 'Sin modelos' },
        { value: 'owned', label: 'Tengo alguno' },
      ],
    },
    {
      kind: 'chips',
      key: 'state',
      label: 'Ficha',
      options: [
        { value: 'web', label: 'Con web' },
        { value: 'incomplete', label: 'Por completar' },
      ],
    },
  ]
}

export function brandMatches(b: WatchBrand, values: FilterValues, data: WatchData) {
  const models = data.models.filter((m) => m.brandId === b.id)
  const modelFlags = [models.length ? 'with' : 'without', models.some((m) => m.isOwned) ? 'owned' : null]
  const state = [b.url ? 'web' : null, !b.countryCode || !b.type || b.minPrice == null ? 'incomplete' : null]
  return (
    chipsOk(values, 'type', [b.type]) &&
    chipsOk(values, 'country', [b.countryCode]) &&
    rangeOk(values, 'minPrice', b.minPrice) &&
    chipsOk(values, 'style', b.tagIds) &&
    chipsOk(values, 'models', modelFlags) &&
    chipsOk(values, 'state', state)
  )
}

// ── Modelos ────────────────────────────────────────────────────────────

export function modelFilterGroups(data: WatchData): FilterGroup[] {
  const brandsUsed = new Set(data.models.map((m) => m.brandId))
  const brandOf = new Map(data.brands.map((b) => [b.id, b]))
  return [
    {
      kind: 'chips',
      key: 'owned',
      label: 'Colección',
      options: [
        { value: 'yes', label: 'Lo tengo' },
        { value: 'no', label: 'No lo tengo' },
      ],
    },
    { kind: 'chips', key: 'brand', label: 'Marca', options: data.brands.filter((b) => brandsUsed.has(b.id)).map((b) => ({ value: b.id, label: b.name })) },
    { kind: 'chips', key: 'country', label: 'País de la marca', options: countryOptions(data.models.map((m) => brandOf.get(m.brandId)?.countryCode ?? null)) },
    { kind: 'chips', key: 'brandType', label: 'Tipo de marca', options: BRAND_TYPES.map((t) => ({ value: t.value, label: t.label })) },
    { kind: 'range', key: 'price', label: 'Precio', unit: '€' },
    {
      kind: 'chips',
      key: 'movement',
      label: 'Movimiento',
      options: MOVEMENTS.filter((mv) => data.models.some((m) => m.movement === mv.value)).map((mv) => ({ value: mv.value, label: mv.label })),
    },
    { kind: 'range', key: 'diameter', label: 'Diámetro', unit: 'mm' },
    { kind: 'chips', key: 'complication', label: 'Complicaciones', options: tagOptions(data, 'complication', data.models.flatMap((m) => m.tagIds)) },
    { kind: 'chips', key: 'style', label: 'Estilo', options: tagOptions(data, 'style', data.models.flatMap((m) => m.tagIds)) },
    { kind: 'range', key: 'year', label: 'Año', unit: '' },
    {
      kind: 'chips',
      key: 'state',
      label: 'Ficha',
      options: [
        { value: 'photo', label: 'Con foto' },
        { value: 'nophoto', label: 'Sin foto' },
        { value: 'reference', label: 'Con referencia' },
        { value: 'web', label: 'Con web' },
        { value: 'incomplete', label: 'Por completar' },
      ],
    },
  ]
}

export function modelMatches(m: WatchModel, values: FilterValues, data: WatchData) {
  const brand = data.brands.find((b) => b.id === m.brandId)
  const state = [
    m.photoPath ? 'photo' : 'nophoto',
    m.reference ? 'reference' : null,
    m.url ? 'web' : null,
    !m.movement || m.price == null || m.diameterMm == null ? 'incomplete' : null,
  ]
  return (
    chipsOk(values, 'owned', [m.isOwned ? 'yes' : 'no']) &&
    chipsOk(values, 'brand', [m.brandId]) &&
    chipsOk(values, 'country', [brand?.countryCode]) &&
    chipsOk(values, 'brandType', [brand?.type]) &&
    rangeOk(values, 'price', m.price) &&
    chipsOk(values, 'movement', [m.movement]) &&
    rangeOk(values, 'diameter', m.diameterMm) &&
    chipsOk(values, 'complication', m.tagIds) &&
    chipsOk(values, 'style', m.tagIds) &&
    rangeOk(values, 'year', m.year) &&
    chipsOk(values, 'state', state)
  )
}

// ── Panel ──────────────────────────────────────────────────────────────

const small = 'h-10 w-full rounded-lg border border-[rgba(27,42,34,0.22)] bg-[#FBF8F1] px-3 text-[15px] outline-none focus:border-[#183A2B]'

export function FilterPanel({
  groups,
  values,
  onChange,
  shown,
  total,
}: {
  groups: FilterGroup[]
  values: FilterValues
  onChange: (v: FilterValues) => void
  shown: number
  total: number
}) {
  const [open, setOpen] = useState(false)
  const count = activeCount(values)
  const visible = groups.filter((g) => g.kind === 'range' || g.options.length > 0)

  const toggle = (key: string, value: string) => {
    const cur = Array.isArray(values[key]) ? (values[key] as string[]) : []
    onChange({ ...values, [key]: cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value] })
  }
  const setRange = (key: string, side: 'min' | 'max', v: string) => {
    const cur = values[key] && !Array.isArray(values[key]) ? (values[key] as { min: string; max: string }) : { min: '', max: '' }
    onChange({ ...values, [key]: { ...cur, [side]: v } })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={`flex h-10 items-center gap-2 rounded-lg border px-3.5 text-[14px] font-semibold ${
            count ? 'border-[#183A2B] bg-[#183A2B] text-[#FBF8F1]' : 'border-[rgba(27,42,34,0.22)] bg-[#FBF8F1] text-[#1B2A22]'
          }`}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
          </svg>
          Filtros{count ? ` · ${count}` : ''}
        </button>
        <span className="text-[12px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: MONO }}>
          {shown === total ? `${total}` : `${shown} de ${total}`}
        </span>
        {count > 0 && (
          <button type="button" onClick={() => onChange({})} className="ml-auto h-10 px-2 text-[14px] font-semibold text-[#9A3F12] underline-offset-2 hover:underline">
            Limpiar
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-4 rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#F1EBDD] p-3.5">
          {visible.map((g) => (
            <div key={g.key} className="flex flex-col gap-2">
              <span className="text-[11px] uppercase tracking-[0.06em] text-[#56645A]" style={{ fontFamily: MONO }}>
                {g.label}
              </span>
              {g.kind === 'chips' ? (
                <div className="flex flex-wrap gap-2">
                  {g.options.map((o) => (
                    <ToggleChip
                      key={o.value}
                      active={Array.isArray(values[g.key]) && (values[g.key] as string[]).includes(o.value)}
                      onClick={() => toggle(g.key, o.value)}
                    >
                      {o.label}
                    </ToggleChip>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {(['min', 'max'] as const).map((side) => {
                    const r = values[g.key] && !Array.isArray(values[g.key]) ? (values[g.key] as { min: string; max: string }) : { min: '', max: '' }
                    return (
                      <input
                        key={side}
                        className={small}
                        value={r[side]}
                        onChange={(e) => setRange(g.key, side, e.target.value)}
                        inputMode="decimal"
                        placeholder={`${side === 'min' ? 'Desde' : 'Hasta'}${g.unit ? ` (${g.unit})` : ''}`}
                        aria-label={`${g.label} ${side === 'min' ? 'desde' : 'hasta'}`}
                      />
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
