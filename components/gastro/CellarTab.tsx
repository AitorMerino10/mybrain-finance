'use client'

import { bottlesLeft, cellarValue, coverPhoto, euros } from '@/lib/gastro/calc'
import type { GastroItem } from '@/lib/gastro/types'
import { Cover, DISPLAY, softButton } from './ui'

/** Lo que hay en casa ahora mismo. */
export function CellarTab({ items, onOpen, onOpenBottle }: { items: GastroItem[]; onOpen: (id: string) => void; onOpenBottle: (item: GastroItem) => void }) {
  const wines = items.filter((item) => item.kind === 'wine' && bottlesLeft(item) > 0).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const bottles = wines.reduce((sum, item) => sum + bottlesLeft(item), 0)
  const value = wines.reduce((sum, item) => sum + cellarValue(item), 0)

  if (wines.length === 0) {
    return (
      <div className="py-10">
        <h2 className="text-[26px]" style={{ fontFamily: DISPLAY }}>
          La bodega está vacía
        </h2>
        <p className="mt-2 max-w-md text-[17px] text-[#6E5D52]">Abre un vino y pulsa «Añadir botellas» cuando compréis. Al beber una, pulsa «Abrir botella» y se descuenta sola.</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-[24px] leading-tight" style={{ fontFamily: DISPLAY }}>
        {bottles === 1 ? '1 botella en casa' : `${bottles} botellas en casa`}
        {value > 0 && `, por ${euros(value)}`}
      </h2>
      <ul className="flex flex-col divide-y divide-[#E5DAC5] overflow-hidden rounded-xl bg-white ring-1 ring-[#E5DAC5]">
        {wines.map((item) => (
          <li key={item.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
            <button type="button" onClick={() => onOpen(item.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4">
              <Cover url={coverPhoto(item)?.url ?? null} kind="wine" alt="" className="h-16 w-14 shrink-0 rounded-md" />
              <span className="min-w-0">
                <span className="line-clamp-2 text-[18px] leading-snug" style={{ fontFamily: DISPLAY }}>
                  {item.name}
                </span>
                <span className="block text-[15px] text-[#6E5D52]">
                  {[bottlesLeft(item) === 1 ? '1 botella' : `${bottlesLeft(item)} botellas`, item.type, item.country].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
            <button type="button" className={`${softButton} shrink-0`} onClick={() => onOpenBottle(item)} aria-label={`Abrir una botella de ${item.name}`}>
              Abrir
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
