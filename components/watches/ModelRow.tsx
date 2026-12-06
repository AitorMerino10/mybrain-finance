'use client'

import type { WatchData, WatchModel } from '@/lib/watches/types'
import { MOVEMENTS, formatPrice } from '@/lib/watches/constants'
import { MONO, SERIF } from './ui'

export function Thumb({ url, alt, label = '⌚' }: { url: string | null; alt: string; label?: string }) {
  if (url) {
    return (
      <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F1EBDD]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} loading="lazy" className="h-full w-full object-contain" />
      </span>
    )
  }
  return (
    <span
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#E7E0CE] text-[10px] font-bold uppercase tracking-[0.06em] text-[#5F6A61]"
      style={{ fontFamily: MONO }}
      aria-hidden
    >
      {label}
    </span>
  )
}

/** Datos cortos de un modelo: precio, movimiento, diámetro. */
export function modelFacts(m: WatchModel) {
  return [
    MOVEMENTS.find((x) => x.value === m.movement)?.label,
    m.diameterMm != null ? `${m.diameterMm} mm` : null,
    m.year != null ? String(m.year) : null,
    m.isOwned ? 'Lo tengo' : null,
  ].filter(Boolean) as string[]
}

export function ModelRowContent({ model, data, showBrand = true }: { model: WatchModel; data: WatchData; showBrand?: boolean }) {
  const brand = data.brands.find((b) => b.id === model.brandId)?.name ?? ''
  const price = formatPrice(model.price)
  const facts = modelFacts(model)
  return (
    <>
      <Thumb url={model.photoUrl} alt={`${brand} ${model.name}`} />
      <span className="min-w-0 flex-1 text-left">
        {showBrand && <span className="block truncate text-[20px] font-semibold leading-tight" style={{ fontFamily: SERIF }}>{brand}</span>}
        <span className={`block truncate ${showBrand ? 'text-[15px] text-[#24382C]' : 'text-[19px] font-semibold'}`}>{model.name}</span>
        <span className="mt-0.5 block truncate text-[11px] uppercase tracking-[0.04em] text-[#56645A]" style={{ fontFamily: MONO }}>
          {facts.join(' · ')}
        </span>
      </span>
      {price && <span className="shrink-0 whitespace-nowrap text-[15px] font-semibold tabular-nums text-[#1B2A22]">{price}</span>}
    </>
  )
}
