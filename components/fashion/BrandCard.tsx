'use client'

import { cleanUrl } from '@/lib/fashion/constants'
import type { FashionBrand, FashionCategory } from '@/lib/fashion/types'
import { CategoryTag, PinIcon, PriceTag, cardClass } from './ui'

export function storeSummary(brand: FashionBrand) {
  const cities = Array.from(new Set(brand.stores.map((s) => s.city)))
  if (cities.length === 0) return null
  return cities.length <= 3 ? cities.join(', ') : `${cities.slice(0, 2).join(', ')} y ${cities.length - 2} más`
}

/** Dirección corta: "bimani.com" o "instagram.com/bimani". */
function shortUrl(href: string) {
  const { hostname, pathname } = new URL(href)
  const host = hostname.replace(/^www\./, '')
  return host === 'instagram.com' ? `${host}${pathname.replace(/\/$/, '')}` : host
}

/** Toda la tarjeta abre la ficha (el botón del nombre se estira encima); solo el enlace de la web queda aparte. */
export function BrandCard({ brand, categories, onOpen }: { brand: FashionBrand; categories: FashionCategory[]; onOpen: () => void }) {
  const cities = storeSummary(brand)
  const url = cleanUrl(brand.url)
  return (
    <article className={`${cardClass} relative flex flex-col gap-3 p-5 transition-transform duration-200 hover:-translate-y-0.5`}>
      <h3 className="text-[20px] font-semibold leading-tight">
        <button type="button" onClick={onOpen} className="break-words text-left after:absolute after:inset-0 after:rounded-xl">
          {brand.name}
        </button>
      </h3>
      <p className={`text-[15px] leading-snug ${brand.note ? 'text-[#5F5042]' : 'text-[#7A6A5B]'}`}>{brand.note ?? 'Sin comentario'}</p>
      <div className="flex flex-wrap gap-1.5">
        {categories
          .filter((c) => brand.categoryIds.includes(c.id))
          .map((c) => (
            <CategoryTag key={c.id} name={c.name} />
          ))}
        <PriceTag tiers={brand.priceTiers} />
      </div>
      <div className="mt-auto flex flex-col items-start">
        {cities && (
          <span className="inline-flex items-center gap-1.5 text-[14px] text-[#6F5F50]">
            <PinIcon className="h-4 w-4 shrink-0 text-[#CF6D2B]" />
            {cities}
          </span>
        )}
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 -mb-3 inline-flex min-h-[44px] max-w-full items-center text-[15px] text-[#A9470F] underline underline-offset-4"
          >
            <span className="truncate">{shortUrl(url)}</span>
          </a>
        ) : (
          <span className="-mb-3 inline-flex min-h-[44px] items-center text-[15px] text-[#7A6A5B]">Sin web</span>
        )}
      </div>
    </article>
  )
}
