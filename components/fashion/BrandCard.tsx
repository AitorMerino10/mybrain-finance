'use client'

import type { FashionBrand, FashionCategory } from '@/lib/fashion/types'
import { CategoryTag, DISPLAY, PinIcon, PriceTag, cardClass } from './ui'

export function storeSummary(brand: FashionBrand) {
  const cities = Array.from(new Set(brand.stores.map((s) => s.city)))
  if (cities.length === 0) return null
  return cities.length <= 3 ? cities.join(', ') : `${cities.slice(0, 2).join(', ')} y ${cities.length - 2} más`
}

export function BrandCard({ brand, categories, onOpen }: { brand: FashionBrand; categories: FashionCategory[]; onOpen: () => void }) {
  const cities = storeSummary(brand)
  return (
    <button type="button" onClick={onOpen} className={`${cardClass} flex w-full flex-col gap-3 p-5 text-left transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.99]`}>
      <span className="break-words text-[28px] font-semibold leading-[1.05]" style={{ fontFamily: DISPLAY }}>
        {brand.name}
      </span>
      {brand.note && <span className="text-[15px] leading-snug text-[#6B5560]">{brand.note}</span>}
      <span className="flex flex-wrap gap-1.5">
        {categories
          .filter((c) => brand.categoryIds.includes(c.id))
          .map((c) => (
            <CategoryTag key={c.id} category={c} />
          ))}
        <PriceTag tiers={brand.priceTiers} />
      </span>
      {cities && (
        <span className="mt-auto inline-flex items-center gap-1.5 text-[14px] text-[#7A636E]">
          <PinIcon className="h-4 w-4 shrink-0 text-[#C2748A]" />
          {cities}
        </span>
      )}
    </button>
  )
}
