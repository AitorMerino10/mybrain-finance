export type PriceTier = 'bajo' | 'medio' | 'alto'

export type FashionCategory = { id: string; name: string; order: number }

export type FashionStore = {
  id: string
  brandId: string
  address: string | null
  city: string
  countryCode: string
  placeId: string | null
  latitude: number | null
  longitude: number | null
  /** Ya se buscó en Google (aunque no apareciera) */
  geocoded: boolean
  note: string | null
}

export type FashionBrand = {
  id: string
  name: string
  priceTiers: PriceTier[]
  note: string | null
  url: string | null
  categoryIds: string[]
  stores: FashionStore[]
}

export type SuggestionStatus = 'new' | 'saved' | 'dismissed'

export type FashionSuggestion = {
  id: string
  status: SuggestionStatus
  createdAt: string
  name: string
  reason: string | null
  url: string
  priceTiers: PriceTier[]
  /** Nombres de categoría, tal como los tiene la persona */
  categories: string[]
  city: string | null
  address: string | null
}

export type FashionData = {
  categories: FashionCategory[]
  brands: FashionBrand[]
  /** Todo lo que Descubrir ha encontrado para la dueña o el dueño de las marcas, lo buscara quien lo buscara */
  suggestions: FashionSuggestion[]
}

export type StoreInput = {
  /** null = tienda nueva */
  id: string | null
  address: string | null
  city: string
  countryCode: string
  placeId: string | null
  latitude: number | null
  longitude: number | null
  note: string | null
}

export type BrandInput = {
  name: string
  priceTiers: PriceTier[]
  note: string | null
  url: string | null
  categoryIds: string[]
  stores: StoreInput[]
}

/** Lo que devuelve la IA al leer la web de una marca. */
export type BrandProposal = {
  name: string | null
  url: string | null
  priceTiers: PriceTier[]
  categories: string[]
  note: string | null
  stores: { address: string | null; city: string; countryCode: string }[]
}
