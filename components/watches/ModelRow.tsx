'use client'

import type { WatchData, WatchModel } from '@/lib/watches/types'
import { MOVEMENTS, formatPrice } from '@/lib/watches/constants'
import { MONO } from './ui'

export function Thumb({ url, alt, label = '⌚' }: { url: string | null; alt: string; label?: string }) {
  if (url) {
    return (
      <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#ECE8DC]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} loading="lazy" className="h-full w-full object-contain" />
      </span>
    )
  }
  return (
    <span
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#D3CDB9] text-[10px] font-bold uppercase tracking-[0.06em] text-[#6F6B57]"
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
  const price = formatPrice(model.price, model.currency)
  const facts = modelFacts(model)
  return (
    <>
      <Thumb url={model.photoUrl} alt={`${brand} ${model.name}`} />
      <span className="min-w-0 flex-1 text-left">
        {showBrand && <span className="block truncate text-[17px] font-bold leading-tight">{brand}</span>}
        <span className={`block truncate ${showBrand ? 'text-[15px] text-[#2F3A21]' : 'text-[17px] font-bold'}`}>{model.name}</span>
        <span className="mt-0.5 block truncate text-[11px] uppercase tracking-[0.04em] text-[#555B4A]" style={{ fontFamily: MONO }}>
          {facts.join(' · ')}
        </span>
      </span>
      {price && <span className="shrink-0 whitespace-nowrap text-[15px] font-bold text-[#3F4E2C]">{price}</span>}
    </>
  )
}
