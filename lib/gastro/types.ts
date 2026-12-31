export type GastroKind = 'recipe' | 'wine' | 'restaurant'
export type GastroListKey = 'status' | 'recipe_type' | 'cuisine' | 'wine_type' | 'country' | 'tag'

export type GastroPhoto = { id: string; entryId: string | null; path: string; url: string | null }
export type GastroOpinion = { userId: string; rating: number | null; comment: string | null }

/** Gasto de Finance, lo justo para reconocerlo */
export type GastroExpense = { id: string; amount: number; date: string; label: string; detail: string }

/** `isFull`: el importe entero es de esta entrada; si no, es un ticket que cubre más cosas. */
export type GastroLink = { id: string; isFull: boolean; expense: GastroExpense }

export type GastroEntry = {
  id: string
  date: string
  cost: number | null
  /** Compra de la bodega de la que salió la botella */
  purchaseId: string | null
  opinions: GastroOpinion[]
  photos: GastroPhoto[]
  links: GastroLink[]
}

export type GastroPurchase = { id: string; date: string; bottles: number; price: number | null; links: GastroLink[] }

export type GastroItem = {
  id: string
  kind: GastroKind
  name: string
  /** 'want', 'tried' o el nombre de un estado propio */
  status: string
  type: string | null
  country: string | null
  tags: string[]
  note: string | null
  url: string | null
  ingredients: string | null
  steps: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  placeId: string | null
  price: number | null
  photos: GastroPhoto[]
  /** De la más reciente a la más antigua */
  entries: GastroEntry[]
  purchases: GastroPurchase[]
}

export type GastroOption = { id: string; list: GastroListKey; name: string; order: number }

export type GastroConfig = { familyId: string | null; cellar: boolean }

export type GastroData = {
  /** null: esta persona aún no ha elegido cómo usar Gastro */
  config: GastroConfig | null
  /** Alguien de la familia ya tiene un Gastro común */
  familyHasCommon: boolean
  items: GastroItem[]
  options: GastroOption[]
}
