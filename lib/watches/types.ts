export type WatchTag = { id: string; kind: 'style' | 'complication'; name: string }

export type WatchBrand = {
  id: string
  name: string
  countryCode: string | null
  type: 'classic' | 'microbrand' | null
  /** Precio mínimo de la marca, en euros */
  minPrice: number | null
  note: string | null
  url: string | null
  photoPath: string | null
  photoUrl: string | null
  tagIds: string[]
}

/** Ficha técnica de un modelo (todo opcional) */
export type WatchSpecs = {
  caliber: string | null
  powerReserveH: number | null
  thicknessMm: number | null
  lugWidthMm: number | null
  waterResistanceM: number | null
  caseMaterial: string | null
  crystal: string | null
}

export type WatchModel = {
  id: string
  brandId: string
  name: string
  reference: string | null
  price: number | null
  currency: string
  movement: string | null
  frequencyHz: number | null
  year: number | null
  diameterMm: number | null
  specs: WatchSpecs
  /** De dónde sale el precio (tienda, subasta, conversión…) */
  priceSource: string | null
  priceCheckedAt: string | null
  note: string | null
  url: string | null
  photoPath: string | null
  photoUrl: string | null
  isOwned: boolean
  tagIds: string[]
}

export type WatchListItem = {
  id: string
  listId: string
  brandId: string | null
  modelId: string | null
  position: number
  note: string | null
}

export type WatchList = { id: string; name: string; isRanked: boolean; order: number; items: WatchListItem[] }

export type WatchResource = { id: string; name: string; kind: string; note: string | null; url: string | null }

export type WatchData = {
  brands: WatchBrand[]
  models: WatchModel[]
  tags: WatchTag[]
  lists: WatchList[]
  resources: WatchResource[]
}

export type WatchCaptureProposal = {
  brand: string | null
  model: string | null
  price: number | null
  currency: string
  countryCode: string | null
  brandType: 'classic' | 'microbrand' | null
  movement: string | null
  frequencyHz: number | null
  note: string | null
  reference: string | null
  year: number | null
  diameterMm: number | null
  complications: string[]
  styles: string[]
  modelUrl: string | null
  /** Precio de entrada de la marca, en euros */
  brandMinPrice: number | null
  brandNote: string | null
  brandUrl: string | null
  /** Foto ya subida al almacenamiento (si venía en el enlace) */
  photoPath: string | null
  photoUrl: string | null
}
