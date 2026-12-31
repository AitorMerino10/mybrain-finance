import type { GastroKind, GastroListKey } from './types'

export const GASTRO_PHOTO_BUCKET = 'gastro-photos'

export const WANT = 'want'
export const TRIED = 'tried'

type KindCopy = {
  /** Trozo de la dirección (?tab=) */
  tab: string
  plural: string
  one: string
  add: string
  typeList: GastroListKey
  typeLabel: string
  tried: string
  addEntry: string
  entries: (n: number) => string
  entryTitle: string
}

export const KINDS: Record<GastroKind, KindCopy> = {
  recipe: {
    tab: 'recetas',
    plural: 'Recetas',
    one: 'receta',
    add: 'Nueva receta',
    typeList: 'recipe_type',
    typeLabel: 'Tipo de plato',
    tried: 'Probadas',
    addEntry: 'La hemos hecho',
    entries: (n) => (n === 1 ? '1 vez hecha' : `${n} veces hecha`),
    entryTitle: 'Día que la hicimos',
  },
  wine: {
    tab: 'vinos',
    plural: 'Vinos',
    one: 'vino',
    add: 'Nuevo vino',
    typeList: 'wine_type',
    typeLabel: 'Tipo de vino',
    tried: 'Probados',
    addEntry: 'Lo hemos bebido',
    entries: (n) => (n === 1 ? '1 vez bebido' : `${n} veces bebido`),
    entryTitle: 'Día que lo bebimos',
  },
  restaurant: {
    tab: 'restaurantes',
    plural: 'Restaurantes',
    one: 'restaurante',
    add: 'Nuevo restaurante',
    typeList: 'cuisine',
    typeLabel: 'Tipo de cocina',
    tried: 'Probados',
    addEntry: 'Hemos ido',
    entries: (n) => (n === 1 ? '1 visita' : `${n} visitas`),
    entryTitle: 'Visita',
  },
}
export const KIND_ORDER: GastroKind[] = ['recipe', 'wine', 'restaurant']

export const statusLabel = (status: string) => (status === WANT ? 'Queremos probar' : status === TRIED ? 'Probado' : status)

/** Listas que se pueden cambiar en Ajustes, y con qué empiezan. */
export const LISTS: { key: GastroListKey; title: string; hint?: string; defaults: string[] }[] = [
  {
    key: 'status',
    title: 'Estados',
    hint: '«Queremos probar» y «Probado» vienen siempre: al apuntar la primera vez, la ficha pasa sola a «Probado».',
    defaults: [],
  },
  { key: 'recipe_type', title: 'Tipos de plato', defaults: ['Entrante', 'Plato principal', 'Postre', 'Salsa'] },
  { key: 'wine_type', title: 'Tipos de vino', defaults: ['Tinto', 'Blanco', 'Champagne', 'Rosé'] },
  { key: 'country', title: 'Países', defaults: ['España', 'Francia', 'Italia', 'Portugal', 'Alemania', 'Argentina', 'Chile'] },
  { key: 'cuisine', title: 'Tipos de cocina', defaults: ['Española', 'Italiana', 'Japonesa', 'Mexicana', 'Asador', 'Tapas'] },
  { key: 'tag', title: 'Etiquetas', hint: 'Sirven para recetas, vinos y restaurantes.', defaults: ['Para repetir', 'Ocasión especial'] },
]
