'use client'

import { bottlesLeft, coverPhoto } from '@/lib/gastro/calc'
import type { GastroItem } from '@/lib/gastro/types'
import { Cover, DISPLAY, softButton } from './ui'

/** Los vinos que hay en casa, con el botón de abrir a mano. */
export function HomeBottles({ wines, onOpen, onOpenBottle }: { wines: GastroItem[]; onOpen: (id: string) => void; onOpenBottle: (item: GastroItem) => void }) {
  return (
    <ul className="flex flex-col divide-y divide-[#E5DAC5] overflow-hidden rounded-xl bg-white ring-1 ring-[#E5DAC5]">
      {wines.map((item) => (
        <li key={item.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
          <button type="button" onClick={() => onOpen(item.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4">
            <Cover url={coverPhoto(item)?.url ?? null} kind="wine" alt="" className="h-16 w-14 shrink-0 rounded-md" />
            <span className="min-w-0">
              <span className="line-clamp-2 text-[18px] leading-snug" style={DISPLAY}>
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
  )
}
