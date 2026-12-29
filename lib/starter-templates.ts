import type { Database } from '@/types/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Category, Subcategory } from '@/lib/categories'
import type { BudgetType } from '@/lib/budgets'

/**
 * Sugerencias de partida para quien empieza: verticales con sus subverticales y las partidas
 * del presupuesto, ya relacionadas entre sí. Nada se crea hasta que la persona lo acepta.
 */

export type PartidaKey = 'fixed' | 'necessary' | 'life' | 'travel'

export type SubTemplate = { name: string; partida: PartidaKey; aliases?: string[] }

export type VerticalTemplate = {
  key: string
  name: string
  emoji: string
  description: string
  /** Partida de lo que no encaja en ninguna de sus subverticales */
  partida: PartidaKey
  /** Todo lo que cuelga de ella va a su partida, aunque se llame como algo de otra vertical (gasolina de un viaje) */
  strict?: boolean
  aliases: string[]
  subs: SubTemplate[]
}

export type PartidaTemplate = {
  key: PartidaKey
  name: string
  emoji: string
  periodicity: 'monthly' | 'annual'
  /** Para qué sirve, en una frase */
  purpose: string
  /** Cómo saber si un gasto va aquí */
  question: string
  aliases: string[]
}

export const PARTIDA_TEMPLATES: PartidaTemplate[] = [
  {
    key: 'fixed',
    name: 'Fijo',
    emoji: '📌',
    periodicity: 'monthly',
    purpose: 'Lo que se paga sí o sí y cuesta casi lo mismo cada mes.',
    question: '¿Llega el recibo aunque no hagas nada?',
    aliases: ['fijos', 'gastos fijos'],
  },
  {
    key: 'necessary',
    name: 'Necesario',
    emoji: '🛒',
    periodicity: 'monthly',
    purpose: 'Lo imprescindible, pero tú decides cuánto gastas.',
    question: '¿Lo necesitas, aunque puedas ajustar el importe?',
    aliases: ['necesarios', 'gastos necesarios'],
  },
  {
    key: 'life',
    name: 'Vida',
    emoji: '🎉',
    periodicity: 'monthly',
    purpose: 'Lo que eliges para disfrutar. Es lo primero que puedes recortar.',
    question: '¿Podrías pasar este mes sin ello?',
    aliases: [],
  },
  {
    key: 'travel',
    name: 'Viajes',
    emoji: '✈️',
    periodicity: 'annual',
    purpose: 'No se gasta todos los meses, así que se pone un total para todo el año.',
    question: '¿Es de una escapada o de las vacaciones?',
    aliases: ['viaje', 'vacaciones'],
  },
]

export const VERTICAL_TEMPLATES: VerticalTemplate[] = [
  {
    key: 'home',
    name: 'Gastos casa',
    emoji: '🏠',
    description: 'Lo que compras para la casa',
    partida: 'necessary',
    aliases: ['casa', 'hogar', 'gastos de casa', 'gastos del hogar'],
    subs: [
      { name: 'Compra comida', partida: 'necessary', aliases: ['compra', 'supermercado'] },
      { name: 'Limpieza', partida: 'necessary' },
      { name: 'Reparaciones', partida: 'necessary' },
      { name: 'Muebles y decoración', partida: 'life', aliases: ['muebles', 'decoración'] },
    ],
  },
  {
    key: 'bills',
    name: 'Facturas',
    emoji: '🧾',
    description: 'Los recibos que llegan solos',
    partida: 'fixed',
    aliases: ['factura', 'facturas casa', 'recibo', 'recibos'],
    subs: [
      { name: 'Alquiler o hipoteca', partida: 'fixed', aliases: ['alquiler', 'hipoteca'] },
      { name: 'Luz', partida: 'fixed', aliases: ['electricidad'] },
      { name: 'Agua', partida: 'fixed' },
      { name: 'Gas', partida: 'fixed' },
      { name: 'Internet y móvil', partida: 'fixed', aliases: ['internet', 'wifi', 'móvil', 'teléfono'] },
      { name: 'Comunidad', partida: 'fixed' },
      { name: 'Seguros', partida: 'fixed', aliases: ['seguro de hogar'] },
      { name: 'Suscripciones', partida: 'fixed', aliases: ['netflix', 'icloud', 'amazon prime', 'hbo max'] },
    ],
  },
  {
    key: 'leisure',
    name: 'Ocio',
    emoji: '🍽️',
    description: 'Salir y pasarlo bien',
    partida: 'life',
    aliases: [],
    subs: [
      { name: 'Restaurantes', partida: 'life', aliases: ['restaurante', 'comida fuera', 'comidas fuera'] },
      { name: 'Cafés y copas', partida: 'life', aliases: ['copas', 'cerveza', 'café'] },
      { name: 'Cine y conciertos', partida: 'life', aliases: ['cine', 'conciertos'] },
      { name: 'Fiestas y planes', partida: 'life', aliases: ['fiesta'] },
    ],
  },
  {
    key: 'personal',
    name: 'Personal',
    emoji: '👤',
    description: 'Lo que gastas en ti',
    partida: 'life',
    aliases: [],
    subs: [
      { name: 'Ropa', partida: 'life' },
      { name: 'Peluquería y cuidado', partida: 'necessary', aliases: ['peluquería'] },
      { name: 'Médico y farmacia', partida: 'necessary', aliases: ['médico', 'farmacia', 'medicinas', 'medicamentos'] },
      { name: 'Regalos', partida: 'life' },
      { name: 'Libros y cursos', partida: 'life', aliases: ['libros', 'cursos'] },
    ],
  },
  {
    key: 'sports',
    name: 'Deportes',
    emoji: '🏃',
    description: 'Moverte y competir',
    partida: 'life',
    aliases: ['deporte'],
    subs: [
      { name: 'Gimnasio', partida: 'life', aliases: ['gym'] },
      { name: 'Clases y pistas', partida: 'life' },
      { name: 'Carreras y competiciones', partida: 'life', aliases: ['carreras'] },
      { name: 'Material deportivo', partida: 'life' },
    ],
  },
  {
    key: 'vehicles',
    name: 'Vehículos',
    emoji: '🚗',
    description: 'Coche, moto y lo que conllevan',
    partida: 'necessary',
    aliases: ['vehículo', 'coche', 'moto'],
    subs: [
      { name: 'Gasolina', partida: 'necessary', aliases: ['gasolina coche', 'gasolina moto'] },
      { name: 'Seguro', partida: 'fixed', aliases: ['seguro coche', 'seguro moto'] },
      { name: 'Taller y revisiones', partida: 'necessary', aliases: ['mantenimiento', 'taller'] },
      { name: 'Parking y peajes', partida: 'necessary', aliases: ['parking', 'peajes'] },
      { name: 'Impuesto de circulación', partida: 'fixed', aliases: ['tasa de circulación'] },
    ],
  },
  {
    key: 'travel',
    name: 'Viaje',
    emoji: '✈️',
    description: 'Escapadas y vacaciones',
    partida: 'travel',
    strict: true,
    aliases: ['viajes', 'vacaciones'],
    subs: [
      { name: 'Vuelos y transporte', partida: 'travel', aliases: ['vuelos'] },
      { name: 'Alojamiento', partida: 'travel', aliases: ['hotel'] },
      { name: 'Comida y bebida', partida: 'travel' },
      { name: 'Actividades', partida: 'travel' },
    ],
  },
  {
    key: 'silly',
    name: 'Gastos tontos',
    emoji: '🤦',
    description: 'Los que te podías haber ahorrado',
    partida: 'life',
    aliases: ['caprichos'],
    subs: [
      { name: 'Caprichos', partida: 'life' },
      { name: 'Multas y recargos', partida: 'life', aliases: ['multas'] },
      { name: 'Compras por impulso', partida: 'life' },
      { name: 'Suscripciones sin usar', partida: 'life' },
    ],
  },
]

// ==================== COMPARAR NOMBRES ====================

/** Sin tildes, mayúsculas ni plurales: «Vehículos» y «vehiculo» son lo mismo. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((word) => (word.length > 3 ? word.replace(/s$/, '') : word))
    .join(' ')
}

const sameName = (name: string, item: { name: string; aliases?: string[] }) => {
  const target = normalizeName(name)
  return [item.name, ...(item.aliases ?? [])].some((candidate) => normalizeName(candidate) === target)
}

export const verticalTemplateFor = (name: string): VerticalTemplate | null =>
  VERTICAL_TEMPLATES.find((template) => sameName(name, template)) ?? null

/** Verticales sugeridas que la familia todavía no tiene (con ese nombre o uno equivalente). */
export const missingVerticalTemplates = (existingNames: string[]): VerticalTemplate[] =>
  VERTICAL_TEMPLATES.filter((template) => !existingNames.some((name) => sameName(name, template)))

/** Subverticales sugeridas para una vertical, sin las que ya tiene. */
export function missingSubTemplates(verticalName: string, existingSubs: string[]): SubTemplate[] {
  const template = verticalTemplateFor(verticalName)
  if (!template) return []
  return template.subs.filter((sub) => !existingSubs.some((name) => sameName(name, sub)))
}

export const verticalEmoji = (category: Pick<Category, 'ds_category' | 'ds_icon'>): string =>
  category.ds_icon || verticalTemplateFor(category.ds_category)?.emoji || '🗂️'

/**
 * Partida que le corresponde a una subvertical por su nombre. `exact`: se reconoce la subvertical;
 * si no, se usa la partida general de su vertical. null si no se reconoce nada.
 */
export function suggestPartidaKey(verticalName: string, subName: string): { key: PartidaKey; exact: boolean } | null {
  const vertical = verticalTemplateFor(verticalName)
  const own = vertical?.subs.find((sub) => sameName(subName, sub))
  if (own) return { key: own.partida, exact: true }
  if (vertical?.strict) return { key: vertical.partida, exact: true }
  for (const template of VERTICAL_TEMPLATES) {
    const sub = template.subs.find((item) => sameName(subName, item))
    if (sub) return { key: sub.partida, exact: true }
  }
  return vertical ? { key: vertical.partida, exact: false } : null
}

/** Partida de la familia que equivale a una sugerida (mejor si es de toda la familia). */
export function findPartida(types: BudgetType[], key: PartidaKey): BudgetType | null {
  const template = PARTIDA_TEMPLATES.find((item) => item.key === key)!
  const matches = types.filter((type) => sameName(type.ds_budget_type, template))
  return matches.find((type) => !type.id_user) ?? matches[0] ?? null
}

/** Qué verticales y subverticales sugeridas van a cada partida (para explicarlo). */
export function relationsOfPartida(key: PartidaKey): Array<{ vertical: VerticalTemplate; subs: string[]; all: boolean }> {
  return VERTICAL_TEMPLATES.map((vertical) => {
    const subs = vertical.subs.filter((sub) => sub.partida === key).map((sub) => sub.name)
    return { vertical, subs, all: subs.length === vertical.subs.length }
  }).filter((item) => item.subs.length > 0)
}

// ==================== CREAR LO ACEPTADO ====================

type Client = SupabaseClient<Database>

async function familyPartidas(supabase: Client, idFamily: string): Promise<BudgetType[]> {
  const { data, error } = await supabase.from('pml_dim_budget_type').select('*').eq('id_family', idFamily)
  if (error) throw error
  return data || []
}

/** Relaciona subverticales con partidas. Nunca cambia una relación que ya exista. */
async function insertRelations(supabase: Client, idFamily: string, pairs: Array<{ idSubcategory: string; idBudgetType: string }>): Promise<number> {
  if (pairs.length === 0) return 0
  const { data, error } = await supabase
    .from('pml_rel_subcategory_budget_type')
    .upsert(
      pairs.map((pair) => ({ id_family: idFamily, id_subcategory: pair.idSubcategory, id_budget_type: pair.idBudgetType })),
      { onConflict: 'id_family,id_subcategory', ignoreDuplicates: true }
    )
    .select('id_subcategory')
  if (error) throw error
  return (data || []).length
}

/**
 * Relaciona subverticales recién creadas con las partidas que ya tenga la familia. Es una ayuda: si falla,
 * la vertical se queda creada igual y se puede relacionar a mano desde Presupuestos.
 */
export async function linkNewSubcategories(
  supabase: Client,
  category: Pick<Category, 'id_family' | 'ds_category'>,
  subs: Subcategory[],
  options: { onlyExact?: boolean } = {}
): Promise<void> {
  if (!category.id_family || subs.length === 0) return
  try {
    const types = (await familyPartidas(supabase, category.id_family)).filter((type) => !type.is_archived && !type.id_user)
    const pairs = subs.flatMap((sub) => {
      const suggestion = suggestPartidaKey(category.ds_category, sub.ds_subcategory)
      if (!suggestion || (options.onlyExact && !suggestion.exact)) return []
      const type = findPartida(types, suggestion.key)
      return type ? [{ idSubcategory: sub.id_subcategory, idBudgetType: type.id_budget_type }] : []
    })
    await insertRelations(supabase, category.id_family, pairs)
  } catch (err) {
    console.warn('No se pudieron relacionar las subverticales nuevas:', err)
  }
}

/** Crea una vertical con sus subverticales, al final de la lista. */
export async function createVertical(
  supabase: Client,
  params: { idFamily: string; name: string; emoji: string | null; type: 'Income' | 'Expense'; subs: string[] }
): Promise<{ category: Category; subcategories: Subcategory[] }> {
  const { data: last, error: orderError } = await supabase
    .from('pml_dim_category')
    .select('id_order')
    .eq('id_family', params.idFamily)
    .order('id_order', { ascending: false, nullsFirst: false })
    .limit(1)
  if (orderError) throw orderError

  const { data: category, error } = await supabase
    .from('pml_dim_category')
    .insert({
      id_family: params.idFamily,
      ds_category: params.name.trim(),
      ds_icon: params.emoji,
      is_income: params.type === 'Income',
      is_expense: params.type === 'Expense',
      id_order: (last?.[0]?.id_order ?? 0) + 1,
    })
    .select()
    .single()
  if (error) {
    if (error.code === '23505') throw new Error(`Ya tienes una vertical llamada «${params.name.trim()}»`)
    throw new Error('No se pudo crear la vertical. Inténtalo de nuevo.')
  }
  if (params.subs.length === 0) return { category, subcategories: [] }

  const { data: subcategories, error: subsError } = await supabase
    .from('pml_dim_subcategory')
    .insert(params.subs.map((name) => ({ id_category: category.id_category, ds_subcategory: name.trim() })))
    .select()
  if (subsError) {
    // Sin sus subverticales quedaría a medias: se deshace para poder repetir
    await supabase.from('pml_dim_category').delete().eq('id_category', category.id_category)
    throw new Error('No se pudieron crear las subverticales. Inténtalo de nuevo.')
  }
  if (params.type === 'Expense') await linkNewSubcategories(supabase, category, subcategories || [])
  return { category, subcategories: subcategories || [] }
}

/**
 * Hasta tener partidas propias, los gastos se registran con las globales de ejemplo. Al crear las suyas,
 * esos gastos y recurrentes pasan a la partida equivalente para que no se queden sueltos.
 */
async function adoptGlobalPartidas(supabase: Client, idFamily: string, accepted: Array<{ key: PartidaKey; type: BudgetType }>): Promise<void> {
  if (accepted.length === 0) return
  const { data: globals, error } = await supabase.from('pml_dim_budget_type').select('id_budget_type, ds_budget_type_key').is('id_family', null)
  if (error) throw error
  for (const { key, type } of accepted) {
    const global = globals?.find((item) => item.ds_budget_type_key === key)
    if (!global) continue
    for (const table of ['gnp_fct_transactions', 'pml_cfg_recurring_expense'] as const) {
      const { error: moveError } = await supabase
        .from(table)
        .update({ id_budget_type: type.id_budget_type })
        .eq('id_family', idFamily)
        .eq('id_budget_type', global.id_budget_type)
      if (moveError) throw moveError
    }
  }
}

/**
 * Crea las partidas sugeridas elegidas y las relaciona con las subverticales de la familia que aún no tengan
 * partida. Si la familia la tenía archivada, la recupera en vez de duplicarla.
 */
export async function acceptPartidas(
  supabase: Client,
  idFamily: string,
  keys: PartidaKey[]
): Promise<{ created: number; linked: number }> {
  const existing = await familyPartidas(supabase, idFamily)
  let nextOrder = Math.max(0, ...existing.map((type) => type.id_order)) + 1
  const accepted: Array<{ key: PartidaKey; type: BudgetType }> = []

  for (const template of PARTIDA_TEMPLATES.filter((item) => keys.includes(item.key))) {
    if (findPartida(existing.filter((type) => !type.is_archived), template.key)) continue
    const archived = findPartida(existing.filter((type) => type.is_archived), template.key)
    const { data, error } = archived
      ? await supabase
          .from('pml_dim_budget_type')
          .update({ is_archived: false })
          .eq('id_budget_type', archived.id_budget_type)
          .select()
          .single()
      : await supabase
          .from('pml_dim_budget_type')
          .insert({
            id_family: idFamily,
            ds_budget_type: template.name,
            // El prefijo da a cada partida su color e icono en Analítica
            ds_budget_type_key: `${template.key}_${crypto.randomUUID().slice(0, 8)}`,
            ds_periodicity: template.periodicity,
            id_order: nextOrder++,
          })
          .select()
          .single()
    if (error) throw new Error(`No se pudo crear la partida «${template.name}». Inténtalo de nuevo.`)
    accepted.push({ key: template.key, type: data })
  }
  await adoptGlobalPartidas(supabase, idFamily, accepted)
  if (accepted.length === 0) return { created: 0, linked: 0 }

  const { data: categories, error: categoriesError } = await supabase
    .from('pml_dim_category')
    .select('id_category, ds_category')
    .eq('id_family', idFamily)
    .eq('is_expense', true)
  if (categoriesError) throw categoriesError
  if (!categories || categories.length === 0) return { created: accepted.length, linked: 0 }

  const { data: subs, error: subsError } = await supabase
    .from('pml_dim_subcategory')
    .select('id_subcategory, id_category, ds_subcategory')
    .in('id_category', categories.map((category) => category.id_category))
  if (subsError) throw subsError

  const nameOf = new Map(categories.map((category) => [category.id_category, category.ds_category]))
  const pairs = (subs || []).flatMap((sub) => {
    const suggestion = suggestPartidaKey(nameOf.get(sub.id_category ?? '') ?? '', sub.ds_subcategory)
    const match = accepted.find((item) => item.key === suggestion?.key)
    return match && !match.type.id_user ? [{ idSubcategory: sub.id_subcategory, idBudgetType: match.type.id_budget_type }] : []
  })
  return { created: accepted.length, linked: await insertRelations(supabase, idFamily, pairs) }
}
