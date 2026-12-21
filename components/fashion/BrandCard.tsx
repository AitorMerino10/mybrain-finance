'use client'

import { useState } from 'react'
import { cleanUrl } from '@/lib/fashion/constants'
import { deleteBrand } from '@/lib/fashion/mutations'
import type { FashionBrand, FashionCategory } from '@/lib/fashion/types'
import { withTimeout } from '@/lib/watches/mutations'
import { CategoryTag, PinIcon, PriceTag, cardClass, softButton } from './ui'
import { useReload } from './useFashionData'

/** Ciudades con tienda; `first` (la que se está filtrando) va delante para que no quede en "y 3 más". */
export function storeSummary(brand: FashionBrand, first?: string) {
  const all = Array.from(new Set(brand.stores.map((s) => s.city)))
  const cities = first && all.includes(first) ? [first, ...all.filter((c) => c !== first)] : all
  if (cities.length === 0) return null
  return cities.length <= 3 ? cities.join(', ') : `${cities.slice(0, 2).join(', ')} y ${cities.length - 2} más`
}

/** Dirección corta: "bimani.com" o "instagram.com/bimani". */
export function shortUrl(href: string) {
  const { hostname, pathname } = new URL(href)
  const host = hostname.replace(/^www\./, '')
  return host === 'instagram.com' ? `${host}${pathname.replace(/\/$/, '')}` : host
}

/** Toda la tarjeta abre la ficha (el botón del nombre se estira encima); el enlace de la web y la papelera quedan aparte. */
export function BrandCard({
  brand,
  categories,
  city,
  canDelete,
  onOpen,
}: {
  brand: FashionBrand
  categories: FashionCategory[]
  city?: string
  canDelete: boolean
  onOpen: () => void
}) {
  const reload = useReload()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const cities = storeSummary(brand, city)
  const url = cleanUrl(brand.url)

  async function remove() {
    setBusy(true)
    setError(false)
    try {
      await withTimeout(deleteBrand(brand.id))
      reload()
    } catch {
      setError(true)
      setBusy(false)
    }
  }

  return (
    <article className={`${cardClass} relative flex flex-col gap-3 p-5 transition-transform duration-200 hover:-translate-y-0.5`}>
      <h3 className={`text-[20px] font-semibold leading-tight ${canDelete ? 'pr-9' : ''}`}>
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
      {canDelete && !asking && (
        <button
          type="button"
          onClick={() => setAsking(true)}
          aria-label={`Borrar ${brand.name}`}
          className="absolute right-1.5 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#7A6A5B] hover:bg-[#FBF5EC] hover:text-[#8A2F1C]"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5" />
          </svg>
        </button>
      )}
      {asking && (
        <div role="alertdialog" aria-label={`¿Borrar ${brand.name}?`} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-xl bg-white p-4 text-center">
          <p className="text-[17px] font-medium">¿Borrar {brand.name}?</p>
          <p className="text-[14px] text-[#6F5F50]">{error ? 'No se ha podido borrar. Prueba otra vez.' : 'Se borran también sus tiendas y no se puede deshacer.'}</p>
          <div className="flex gap-2">
            <button type="button" autoFocus className={softButton} onClick={() => setAsking(false)} disabled={busy}>
              Cancelar
            </button>
            <button type="button" onClick={remove} disabled={busy} className="inline-flex h-11 items-center rounded-lg bg-[#8A2F1C] px-4 text-[15px] font-medium text-white hover:bg-[#702415] disabled:opacity-50">
              {busy ? 'Borrando…' : 'Borrar'}
            </button>
          </div>
        </div>
      )}
    </article>
  )
}
