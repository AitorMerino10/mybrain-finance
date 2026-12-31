/**
 * VERSIÓN DE PRUEBA (rama prueba/empezar-de-cero, nunca se fusiona).
 * Imita lo justo de Supabase para usar la app entera con una familia vacía. Los datos viven solo en el
 * navegador (localStorage): no hay conexión con la base de datos real, cuya dirección ni siquiera se incluye.
 */
import schema from './esquema.json'

type Row = Record<string, any>
type Db = Record<string, Row[]>
const tables = schema as unknown as Record<string, { cols: string[]; fk: Record<string, string> }>

export const PRUEBA_USER = '11111111-1111-4111-8111-111111111111'
export const PRUEBA_FAMILY = '22222222-2222-4222-8222-222222222222'
const KEY = 'mybrain:prueba:2'
const META = 'mybrain:prueba-cuenta'
const ORIGIN_DATE = '2026-01-01T00:00:00.000Z'

const PK: Record<string, string[]> = {
  pml_dim_user: ['id_user'],
  pml_dim_family: ['id_family'],
  pml_dim_category: ['id_category'],
  pml_dim_subcategory: ['id_subcategory'],
  pml_dim_tag: ['id_tag'],
  pml_dim_transaction_type: ['id_type'],
  pml_rel_transaction_user: ['id_rel_transaction_user'],
  pml_rel_transaction_tag: ['id_rel_transaction_tag'],
  pml_rel_user_family: ['id_family', 'id_user'],
  pml_log_transaction_changes: ['id_log'],
  pml_cfg_spending_goal: ['id_spending_goal'],
  pml_rel_fund_link: ['id_fund_link'],
  pml_dim_family_request: ['id_request'],
  pml_dim_budget_type: ['id_budget_type'],
  pml_dim_budget_subtype: ['id_budget_subtype'],
  pml_rel_subcategory_budget_type: ['id_rel_subcategory_budget_type'],
  gnp_fct_monthly_budget_close: ['id_monthly_close'],
  gnp_fct_monthly_budget_close_detail: ['id_monthly_close_detail'],
  gnp_fct_fund_movements: ['id_fund_movement'],
  pml_cfg_user_budget: ['id_user_budget'],
  pml_dim_fund: ['id_fund'],
  pml_cfg_budget_plan: ['id_budget_plan'],
  gnp_fct_income_allocation: ['id_income_allocation'],
  pml_cfg_budget_close: ['id_budget_close'],
  pml_cfg_notification_pref: ['id_user'],
  pml_cfg_recurring_expense: ['id_recurring_expense'],
  pml_pending_transaction: ['id_pending_transaction'],
  pml_cfg_card_assignment: ['id_card_assignment'],
  gnp_fct_transactions: ['id_transaction'],
  pml_cfg_gastro: ['id_user'],
  pml_dim_gastro_option: ['id_option'],
  pml_dim_gastro_item: ['id_item'],
  gnp_fct_gastro_purchase: ['id_purchase'],
  gnp_fct_gastro_entry: ['id_entry'],
  gnp_fct_gastro_opinion: ['id_entry', 'id_user'],
  pml_dim_gastro_photo: ['id_photo'],
  pml_rel_gastro_transaction: ['id_link'],
}
const UNIQUE: Record<string, string[][]> = {
  pml_dim_category: [['id_family', 'ds_category']],
  pml_dim_tag: [['id_family', 'ds_tag']],
  pml_dim_budget_type: [['ds_budget_type_key']],
  pml_rel_subcategory_budget_type: [['id_family', 'id_subcategory']],
  pml_cfg_user_budget: [['id_family', 'id_user', 'id_budget_type', 'dt_start_month']],
  pml_cfg_budget_plan: [['id_family', 'id_user', 'dt_start_month']],
  pml_cfg_budget_close: [['id_user', 'dt_close_month', 'id_budget_type']],
  pml_cfg_card_assignment: [['id_family', 'ds_card_key']],
}
const DEFAULTS: Record<string, Row> = {
  pml_dim_gastro_option: { id_user: PRUEBA_USER, nu_order: 0 },
  pml_dim_gastro_item: { id_user: PRUEBA_USER, ds_status: 'want', ds_tags: [] },
  gnp_fct_gastro_purchase: { id_user: PRUEBA_USER },
  gnp_fct_gastro_entry: { id_user: PRUEBA_USER },
  gnp_fct_gastro_opinion: { id_user: PRUEBA_USER },
  pml_dim_gastro_photo: { id_user: PRUEBA_USER },
  pml_rel_gastro_transaction: { id_user: PRUEBA_USER, is_full: true },
  pml_dim_category: { is_income: false, is_expense: true, id_order: 0 },
  pml_dim_tag: { is_hidden: false },
  pml_cfg_spending_goal: { is_active: true },
  pml_dim_budget_type: { id_order: 0, is_archived: false },
  pml_dim_budget_subtype: { id_order: 0, is_archived: false },
  pml_cfg_user_budget: { is_active: true, is_period_amount: false },
  pml_dim_fund: { is_active: true },
  pml_cfg_budget_close: { ft_balance: 0, ft_carried: 0, ft_to_savings: 0 },
  pml_cfg_recurring_expense: { nu_day_of_month: 1, nu_every_months: 1, ds_user_ids: [], is_active: true },
  pml_cfg_card_assignment: { ds_user_ids: [] },
  pml_pending_transaction: { ds_source: 'shortcut' },
}
/** Lo que se borra en cadena (hija → columnas); el resto de referencias impide borrar, como en la real */
const CASCADE: Record<string, string[]> = {
  gnp_fct_gastro_purchase: ['id_item'],
  gnp_fct_gastro_entry: ['id_item'],
  gnp_fct_gastro_opinion: ['id_item', 'id_entry'],
  pml_dim_gastro_photo: ['id_item', 'id_entry'],
  pml_rel_gastro_transaction: ['id_item', 'id_entry', 'id_purchase', 'id_transaction'],
  pml_dim_subcategory: ['id_category'],
  pml_rel_subcategory_budget_type: ['id_subcategory'],
  pml_rel_transaction_user: ['id_transaction'],
  pml_rel_transaction_tag: ['id_transaction', 'id_tag'],
  gnp_fct_income_allocation: ['id_transaction'],
  gnp_fct_fund_movements: ['id_fund'],
  pml_rel_fund_link: ['id_fund'],
}
const SET_NULL: Record<string, string[]> = {
  gnp_fct_gastro_entry: ['id_purchase'],
  gnp_fct_transactions: ['id_budget_subtype'],
  gnp_fct_income_allocation: ['id_budget_subtype'],
  gnp_fct_fund_movements: ['id_transaction', 'id_rel_transaction_user'],
}

function seed(): Db {
  const db: Db = Object.fromEntries(Object.keys(tables).map((name) => [name, []]))
  const put = (table: string, row: Row) => db[table].push(complete(table, { dt_created: ORIGIN_DATE, dt_updated: ORIGIN_DATE, ...row }))
  put('pml_dim_user', { id_user: PRUEBA_USER, ds_user: 'Marcos', ds_email: 'invitado@example.com' })
  put('pml_dim_family', { id_family: PRUEBA_FAMILY, ds_family: 'Mi familia' })
  put('pml_rel_user_family', { id_family: PRUEBA_FAMILY, id_user: PRUEBA_USER, dt_inclusion: ORIGIN_DATE })
  put('pml_dim_transaction_type', { id_type: '33333333-3333-4333-8333-333333333331', ds_type: 'Income' })
  put('pml_dim_transaction_type', { id_type: '33333333-3333-4333-8333-333333333332', ds_type: 'Expense' })
  const globals = [
    ['Fijo', 'fixed', 'monthly'],
    ['Necesario', 'necessary', 'monthly'],
    ['Vida', 'life', 'monthly'],
    ['Excepcional', 'exceptional', 'annual'],
    ['Viaje', 'travel', 'annual'],
  ]
  globals.forEach(([name, key, periodicity], index) =>
    put('pml_dim_budget_type', {
      id_budget_type: `44444444-4444-4444-8444-44444444444${index}`,
      ds_budget_type: name,
      ds_budget_type_key: key,
      ds_periodicity: periodicity,
      id_order: index + 1,
    })
  )
  seedGastro(put)
  return db
}

/** Ejemplos inventados para probar Gastro y su relación con los gastos. */
function seedGastro(put: (table: string, row: Row) => void) {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
  const uid = (group: number, n: number) => `${String(group).repeat(8)}-0000-4000-8000-${String(n).padStart(12, '0')}`
  const PAREJA = '11111111-1111-4111-8111-222222222222'
  put('pml_dim_user', { id_user: PAREJA, ds_user: 'Lucía', ds_email: 'pareja@example.com' })
  put('pml_rel_user_family', { id_family: PRUEBA_FAMILY, id_user: PAREJA, dt_inclusion: ORIGIN_DATE })

  const [ocio, casa, fuera, vino, compra] = [uid(5, 1), uid(5, 2), uid(6, 1), uid(6, 2), uid(6, 3)]
  put('pml_dim_category', { id_category: ocio, id_family: PRUEBA_FAMILY, ds_category: 'Ocio', ds_icon: '🎉', id_order: 1 })
  put('pml_dim_category', { id_category: casa, id_family: PRUEBA_FAMILY, ds_category: 'Gastos casa', ds_icon: '🏠', id_order: 2 })
  put('pml_dim_subcategory', { id_subcategory: fuera, id_category: ocio, ds_subcategory: 'Comer fuera' })
  put('pml_dim_subcategory', { id_subcategory: vino, id_category: ocio, ds_subcategory: 'Vino' })
  put('pml_dim_subcategory', { id_subcategory: compra, id_category: casa, ds_subcategory: 'Supermercado' })
  const expenses: [number, number, string, string, number, string | null][] = [
    [1, 68.4, ocio, fuera, 3, 'Casa Lola'],
    [2, 74.2, ocio, fuera, 41, 'Casa Lola'],
    [3, 52, ocio, fuera, 9, 'Trattoria Nonna'],
    [4, 86.35, casa, compra, 5, 'Supermercado'],
    [5, 63.1, casa, compra, 12, 'Supermercado'],
    [6, 81, ocio, vino, 20, 'La Vinoteca'],
    [7, 38.5, ocio, fuera, 1, 'Sushi Kaito'],
  ]
  for (const [n, amount, category, subcategory, ago, name] of expenses) {
    put('gnp_fct_transactions', {
      id_transaction: uid(7, n), id_family: PRUEBA_FAMILY, id_user_creator: PRUEBA_USER, id_type: '33333333-3333-4333-8333-333333333332',
      ft_amount: amount, dt_date: day(ago), ds_month_declared: day(ago).slice(0, 7), id_category: category, id_subcategory: subcategory, ds_comments: name,
    })
    const both = [PRUEBA_USER, PAREJA]
    both.forEach((id_user, i) =>
      put('pml_rel_transaction_user', { id_rel_transaction_user: uid(8, n * 10 + i), id_transaction: uid(7, n), id_user, ft_amount_user: amount / 2 }))
  }

  const item = (n: number, row: Row) => put('pml_dim_gastro_item', { id_item: uid(9, n), id_user: PRUEBA_USER, dt_created: `${day(n)}T12:00:00.000Z`, ...row })
  item(1, {
    ds_kind: 'recipe', ds_name: 'Risotto de setas', ds_status: 'tried', ds_type: 'Plato principal', ds_tags: ['Para repetir'],
    ds_note: 'Cremoso y sin nata. El truco es no dejar de remover.',
    ds_ingredients: '320 g de arroz arborio\n400 g de setas variadas\n1 cebolla\n1 vaso de vino blanco\n1,2 l de caldo caliente\n80 g de parmesano\n40 g de mantequilla',
    ds_steps: '1. Saltea las setas a fuego fuerte y resérvalas.\n\n2. Pocha la cebolla picada muy fina, 10 minutos a fuego suave.\n\n3. Añade el arroz y remueve 2 minutos.\n\n4. Echa el vino y deja que se evapore.\n\n5. Ve añadiendo el caldo caliente, cazo a cazo, durante 17 minutos.\n\n6. Fuera del fuego, mezcla la mantequilla, el parmesano y las setas. Reposa 2 minutos.',
  })
  item(2, { ds_kind: 'recipe', ds_name: 'Tarta de queso al horno', ds_type: 'Postre', ds_url: 'https://www.youtube.com/results?search_query=tarta+de+queso+al+horno' })
  item(3, { ds_kind: 'wine', ds_name: 'Ribera Crianza', ds_status: 'tried', ds_type: 'Tinto', ds_country: 'España', nu_price: 13.5 })
  item(4, { ds_kind: 'wine', ds_name: 'Champagne Brut', ds_type: 'Champagne', ds_country: 'Francia', nu_price: 39, ds_tags: ['Ocasión especial'] })
  item(5, { ds_kind: 'restaurant', ds_name: 'Casa Lola', ds_status: 'tried', ds_type: 'Tapas', ds_country: 'España', ds_address: 'Calle Mayor 12, 28013 Madrid, España', ft_latitude: 40.4158, ft_longitude: -3.7086, ds_tags: ['Para repetir'] })
  item(6, { ds_kind: 'restaurant', ds_name: 'Sushi Kaito', ds_type: 'Japonesa', ds_country: 'España', ds_address: 'Calle de Ponzano 40, 28003 Madrid, España', ft_latitude: 40.4408, ft_longitude: -3.6992, ds_note: 'Nos lo recomendaron unos amigos. Pedir la barra.' })
  item(7, { ds_kind: 'restaurant', ds_name: 'Asador Itxaso', ds_type: 'Asador', ds_country: 'España', ds_address: 'Kale Nagusia 5, 20003 San Sebastián, Gipuzkoa, España', ft_latitude: 43.3232, ft_longitude: -1.9846 })
  item(8, { ds_kind: 'restaurant', ds_name: 'Tasca do Rio', ds_type: 'Tapas', ds_country: 'Portugal', ds_address: 'Rua da Prata 80, 1100-420 Lisboa, Portugal', ft_latitude: 38.7105, ft_longitude: -9.1368 })
  item(9, { ds_kind: 'wine', ds_name: 'Rioja Reserva', ds_type: 'Tinto', ds_country: 'España', nu_price: 18 })
  item(10, { ds_kind: 'wine', ds_name: 'Douro Tinto', ds_type: 'Tinto', ds_country: 'Portugal', nu_price: 11 })
  item(11, { ds_kind: 'wine', ds_name: 'Malbec de Mendoza', ds_type: 'Tinto', ds_country: 'Argentina', nu_price: 14 })

  put('gnp_fct_gastro_purchase', { id_purchase: uid(4, 1), id_item: uid(9, 3), id_user: PRUEBA_USER, dt_date: day(20), nu_bottles: 6, nu_price: 13.5 })
  const entry = (n: number, itemId: string, ago: number, row: Row, opinions: [string, number, string][]) => {
    put('gnp_fct_gastro_entry', { id_entry: uid(3, n), id_item: itemId, id_user: PRUEBA_USER, dt_date: day(ago), ...row })
    for (const [id_user, nu_rating, ds_comment] of opinions) put('gnp_fct_gastro_opinion', { id_entry: uid(3, n), id_item: itemId, id_user, nu_rating, ds_comment })
  }
  entry(1, uid(9, 1), 5, { nu_cost: 9 }, [[PRUEBA_USER, 4, 'Muy bueno. La próxima, más setas.'], [PAREJA, 5, 'El mejor hasta ahora.']])
  entry(5, uid(9, 1), 47, {}, [[PRUEBA_USER, 3, 'Se nos pasó un poco el arroz.'], [PAREJA, 4, 'Con más parmesano, mejor.']])
  entry(2, uid(9, 3), 8, { id_purchase: uid(4, 1) }, [[PRUEBA_USER, 4, 'Con carne a la brasa, perfecto.']])
  entry(3, uid(9, 5), 3, {}, [[PRUEBA_USER, 5, 'Croquetas y tortilla. Reservar con tiempo.'], [PAREJA, 4, 'Un poco de ruido, pero todo rico.']])
  entry(4, uid(9, 5), 41, {}, [[PRUEBA_USER, 4, 'Primera vez. Volveremos.']])
  const link = (n: number, row: Row) => put('pml_rel_gastro_transaction', { id_link: uid(2, n), id_user: PRUEBA_USER, ...row })
  link(1, { id_item: uid(9, 1), id_entry: uid(3, 1), id_transaction: uid(7, 4), is_full: false })
  link(2, { id_item: uid(9, 5), id_entry: uid(3, 3), id_transaction: uid(7, 1) })
  link(3, { id_item: uid(9, 5), id_entry: uid(3, 4), id_transaction: uid(7, 2) })
  link(4, { id_item: uid(9, 3), id_purchase: uid(4, 1), id_transaction: uid(7, 6) })
}

/** Las funciones de la base de datos que usa Gastro (ver la migración). */
function rpc(name: string, body: any): Response {
  if (!name.startsWith('gastro_')) return json(null)
  const db = load()
  const own = (row: Row, family: string | null) => (family ? row.id_family === family : row.id_user === PRUEBA_USER && !row.id_family)
  if (name === 'gastro_set_space') {
    const config = db.pml_cfg_gastro.find((row) => row.id_user === PRUEBA_USER)
    const previous = config?.id_family ?? null
    const next = { id_user: PRUEBA_USER, id_family: body.p_family, is_cellar_enabled: body.p_cellar }
    if (config) Object.assign(config, next)
    else db.pml_cfg_gastro.push(complete('pml_cfg_gastro', next))
    db.pml_dim_gastro_item.filter((row) => row.id_user === PRUEBA_USER).forEach((row) => (row.id_family = body.p_family))
    const options = db.pml_dim_gastro_option
    if (previous !== body.p_family && !options.some((row) => own(row, body.p_family)))
      options.filter((row) => own(row, previous)).forEach((row) => options.push({ ...row, id_option: crypto.randomUUID(), id_family: body.p_family }))
  }
  if (name === 'gastro_rename_option') {
    const option = db.pml_dim_gastro_option.find((row) => row.id_option === body.p_option)
    if (!option) throw new DbError('P0001', 'Esa opción ya no existe')
    const before = option.ds_name
    option.ds_name = body.p_name
    const kinds: Row = { recipe: 'recipe_type', wine: 'wine_type', restaurant: 'cuisine' }
    db.pml_dim_gastro_item.filter((row) => own(row, option.id_family)).forEach((row) => {
      if (option.ds_list === 'status' && row.ds_status === before) row.ds_status = body.p_name
      if (option.ds_list === kinds[row.ds_kind] && row.ds_type === before) row.ds_type = body.p_name
      if (option.ds_list === 'country' && row.ds_country === before) row.ds_country = body.p_name
      if (option.ds_list === 'tag') row.ds_tags = row.ds_tags.map((tag: string) => (tag === before ? body.p_name : tag))
    })
  }
  save(db)
  return json(null)
}

function complete(table: string, row: Row): Row {
  const now = new Date().toISOString()
  const out: Row = {}
  for (const col of tables[table]?.cols ?? []) out[col] = null
  Object.assign(out, DEFAULTS[table])
  const pk = PK[table]
  if (pk?.length === 1) out[pk[0]] = crypto.randomUUID()
  for (const col of ['dt_created', 'dt_updated']) if (col in out) out[col] = now
  return Object.assign(out, row)
}

function load(): Db {
  if (typeof window === 'undefined') return seed()
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return { ...seed(), ...JSON.parse(saved) }
  } catch {
    // sin almacenamiento o dañado: se empieza de cero
  }
  return seed()
}
function save(db: Db) {
  if (typeof window !== 'undefined') localStorage.setItem(KEY, JSON.stringify(db))
}
export function resetPrueba() {
  for (const store of [localStorage, sessionStorage]) store.clear()
}

// ==================== CONSULTAS ====================

const compare = (value: any, target: string): number => {
  if (typeof value === 'number') return value - Number(target)
  return String(value) < target ? -1 : String(value) > target ? 1 : 0
}

function test(value: any, expression: string): boolean {
  const cut = expression.indexOf('.')
  const op = expression.slice(0, cut)
  const arg = expression.slice(cut + 1)
  const empty = value === null || value === undefined
  switch (op) {
    case 'not':
      return !test(value, arg)
    case 'is':
      return arg === 'null' ? empty : String(value) === arg
    case 'eq':
      return !empty && String(value) === arg
    case 'neq':
      return !empty && String(value) !== arg
    case 'in':
      return !empty && arg.slice(1, -1).split(',').map((item) => item.replace(/^"|"$/g, '')).includes(String(value))
    case 'gt':
      return !empty && compare(value, arg) > 0
    case 'gte':
      return !empty && compare(value, arg) >= 0
    case 'lt':
      return !empty && compare(value, arg) < 0
    case 'lte':
      return !empty && compare(value, arg) <= 0
    default:
      throw new Error(`Versión de prueba: filtro no admitido (${op})`)
  }
}

/** Separa por comas sin entrar en los paréntesis */
function splitTop(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const char of text) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === ',' && depth === 0) {
      parts.push(current)
      current = ''
    } else current += char
  }
  return [...parts, current].map((part) => part.trim()).filter(Boolean)
}

/** Añade las tablas relacionadas que pide el select: `alias:tabla!inner(…)`. null si falta una obligatoria. */
function embed(db: Db, table: string, row: Row, select: string, nested: Array<[string, string]>): Row | null {
  const out = { ...row }
  for (const part of splitTop(select.replace(/\s+/g, ''))) {
    const match = part.match(/^(?:(\w+):)?(\w+)((?:!\w+)*)\((.*)\)$/)
    if (!match) continue
    const [, alias, target, hints, inner] = match
    const name = alias || target
    const filters = nested.filter(([path]) => path.startsWith(`${name}.`)).map(([path, value]) => [path.slice(name.length + 1), value] as const)
    const keep = (item: Row) => filters.every(([col, value]) => test(item[col], value))
    const forward = Object.entries(tables[table]?.fk ?? {}).find(([, ref]) => ref === target)?.[0]
    let value: Row | Row[] | null
    if (forward) {
      const found = (db[target] ?? []).find((item) => item[PK[target][0]] === row[forward] && keep(item))
      value = found ? embed(db, target, found, inner, []) : null
    } else {
      const back = Object.entries(tables[target]?.fk ?? {}).find(([, ref]) => ref === table)?.[0]
      if (!back) throw new Error(`Versión de prueba: relación desconocida ${table} → ${target}`)
      value = (db[target] ?? [])
        .filter((item) => item[back] === row[PK[table][0]] && keep(item))
        .map((item) => embed(db, target, item, inner, []))
        .filter((item): item is Row => item !== null)
    }
    if (hints.includes('!inner') && (value === null || (Array.isArray(value) && value.length === 0))) return null
    out[name] = value
  }
  return out
}

class DbError extends Error {
  constructor(public code: string, message: string, public status = 409) {
    super(message)
  }
}

function remove(db: Db, table: string, rows: Row[]) {
  if (rows.length === 0) return
  const pk = PK[table]?.[0]
  const ids = new Set(rows.map((row) => row[pk]))
  for (const [child, info] of Object.entries(tables)) {
    for (const [col, ref] of Object.entries(info.fk)) {
      if (ref !== table) continue
      const users = (db[child] ?? []).filter((row) => row[col] !== null && ids.has(row[col]))
      if (users.length === 0) continue
      if (CASCADE[child]?.includes(col)) remove(db, child, users)
      else if (SET_NULL[child]?.includes(col)) users.forEach((row) => (row[col] = null))
      else throw new DbError('23503', `Lo usa ${child}`)
    }
  }
  db[table] = db[table].filter((row) => !rows.includes(row))
}

const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const USER = {
  id: PRUEBA_USER,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'invitado@example.com',
  app_metadata: {},
  user_metadata: { full_name: 'Marcos' },
  created_at: ORIGIN_DATE,
}

function rest(url: URL, method: string, headers: Headers, body: any): Response {
  const table = url.pathname.replace('/rest/v1/', '')
  if (!tables[table]) return json({ code: '42P01', message: `Versión de prueba: ${table} no está disponible` }, 404)
  const db = load()
  const prefer = headers.get('prefer') ?? ''
  const params = Array.from(url.searchParams.entries())
  const reserved = ['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']
  const filters = params.filter(([key]) => !reserved.includes(key))
  if (filters.some(([key]) => key === 'or' || key === 'and')) throw new Error('Versión de prueba: filtro or/and no admitido')
  const own = filters.filter(([key]) => !key.includes('.'))
  const matches = (row: Row) => own.every(([key, value]) => test(row[key], value))

  let rows: Row[] = []
  if (method === 'POST') {
    for (const item of Array.isArray(body) ? body : [body]) {
      const row = complete(table, item)
      const target = url.searchParams.get('on_conflict')?.split(',') ?? PK[table] ?? []
      const same = (cols: string[]) => db[table].find((other) => cols.every((col) => row[col] !== null && other[col] === row[col]))
      const conflict = prefer.includes('resolution=') && target.length > 0 ? same(target) : undefined
      if (conflict) {
        if (prefer.includes('merge-duplicates')) rows.push(Object.assign(conflict, item))
        continue
      }
      if ((UNIQUE[table] ?? []).some((cols) => same(cols))) throw new DbError('23505', 'duplicate key value')
      db[table].push(row)
      rows.push(row)
    }
  } else {
    rows = db[table].filter(matches)
    if (method === 'PATCH') {
      const stamp = tables[table].cols.includes('dt_updated') ? { dt_updated: new Date().toISOString() } : {}
      rows.forEach((row) => Object.assign(row, stamp, body))
    }
    if (method === 'DELETE') remove(db, table, rows)
  }
  if (method !== 'GET' && method !== 'HEAD') save(db)

  const nested = filters.filter(([key]) => key.includes('.'))
  let result = rows.map((row) => embed(db, table, row, url.searchParams.get('select') ?? '*', nested)).filter((row): row is Row => row !== null)

  const order = url.searchParams.get('order')?.split(',').map((item) => item.split('.')) ?? []
  if (order.length > 0) {
    result = [...result].sort((a, b) => {
      for (const [col, ...flags] of order) {
        const desc = flags.includes('desc')
        const nullsFirst = flags.includes('nullsfirst') || (desc && !flags.includes('nullslast'))
        const [x, y] = [a[col] ?? null, b[col] ?? null]
        if (x === y) continue
        if (x === null) return nullsFirst ? -1 : 1
        if (y === null) return nullsFirst ? 1 : -1
        const diff = typeof x === 'string' ? x.localeCompare(String(y), 'es') : x < y ? -1 : 1
        if (diff !== 0) return desc ? -diff : diff
      }
      return 0
    })
  }
  const offset = Number(url.searchParams.get('offset') ?? 0)
  const limit = url.searchParams.get('limit')
  result = result.slice(offset, limit ? offset + Number(limit) : undefined)

  if ((headers.get('accept') ?? '').includes('pgrst.object')) {
    if (result.length !== 1) return json({ code: 'PGRST116', message: 'No hay una única fila', details: `The result contains ${result.length} rows` }, 406)
    return json(result[0])
  }
  if (method !== 'GET' && !prefer.includes('return=representation')) return json(null, 204)
  return json(result)
}

/** Sustituye a la red en los clientes de Supabase. Nunca sale una petición. */
export const pruebaFetch: typeof fetch = async (input, init) => {
  const request = input instanceof Request ? input : null
  const url = new URL(request ? request.url : String(input))
  const method = (init?.method ?? request?.method ?? 'GET').toUpperCase()
  try {
    if (url.pathname.startsWith('/auth/v1/user')) {
      const saved = typeof window === 'undefined' ? {} : JSON.parse(localStorage.getItem(META) ?? '{}')
      if (method === 'PUT') {
        Object.assign(saved, JSON.parse(String(init?.body ?? '{}')).data)
        localStorage.setItem(META, JSON.stringify(saved))
      }
      return json({ ...USER, user_metadata: { ...USER.user_metadata, ...saved } })
    }
    if (url.pathname.startsWith('/auth/v1/')) return json({})
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const args = init?.body ?? (request ? await request.text() : null)
      return rpc(url.pathname.replace('/rest/v1/rpc/', ''), args ? JSON.parse(String(args)) : {})
    }
    if (url.pathname.startsWith('/rest/v1/')) {
      const raw = init?.body ?? (request ? await request.text() : null)
      return rest(url, method, new Headers(init?.headers ?? request?.headers), raw ? JSON.parse(String(raw)) : null)
    }
    return json({ message: 'No disponible en la versión de prueba' }, 503)
  } catch (error) {
    if (error instanceof DbError) return json({ code: error.code, message: error.message }, error.status)
    console.error(error)
    return json({ message: error instanceof Error ? error.message : 'Error' }, 500)
  }
}

/** Sesión inventada: solo sirve para el motor de arriba */
export function pruebaSession(): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const exp = Math.floor(Date.now() / 1000) + 86400
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: PRUEBA_USER, exp })}.x`
  return `base64-${encode({ access_token: token, refresh_token: 'x', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: USER })}`
}

// ==================== RUTAS /api QUE USA LA APP ====================

function analytics(body: any): Response {
  const url = new URL('https://prueba.invalid/rest/v1/gnp_fct_transactions')
  const users = body.idUsers?.length > 0
  const tags = body.idTags?.length > 0
  url.searchParams.set(
    'select',
    `*,pml_dim_category(*),pml_dim_subcategory(*),pml_dim_transaction_type(*),pml_rel_transaction_user${users ? '!inner' : ''}(*,pml_dim_user(*)),pml_rel_transaction_tag${tags ? '!inner' : ''}(*,pml_dim_tag(*))`
  )
  const add = (key: string, value: string) => url.searchParams.append(key, value)
  add('id_family', `eq.${body.idFamily}`)
  if (body.idCategories?.length) add('id_category', `in.(${body.idCategories})`)
  if (body.idSubcategories?.length) add('id_subcategory', `in.(${body.idSubcategories})`)
  if (body.monthsDeclared?.length) add('ds_month_declared', `in.(${body.monthsDeclared})`)
  if (body.startMonth) add('ds_month_declared', `gte.${body.startMonth}`)
  if (body.endMonth) add('ds_month_declared', `lte.${body.endMonth}`)
  if (body.dateFrom) add('dt_date', `gte.${body.dateFrom}`)
  if (body.dateTo) add('dt_date', `lte.${body.dateTo}`)
  if (users) add('pml_rel_transaction_user.id_user', `in.(${body.idUsers})`)
  if (tags) add('pml_rel_transaction_tag.id_tag', `in.(${body.idTags})`)
  if (body.limit) {
    add('limit', String(body.limit))
    add('offset', String(body.offset || 0))
  }
  add('order', 'dt_date.desc,id_transaction.asc')
  return rest(url, 'GET', new Headers(), null)
}

async function analyticsRoute(body: any): Promise<Response> {
  const rows = (await analytics(body).json()) as Row[]
  return json({
    transactions: rows.map((row) => {
      const users = row.pml_rel_transaction_user.map((item: Row) => ({ id_user: item.id_user, ds_user: item.pml_dim_user?.ds_user ?? null, ft_amount_user: item.ft_amount_user }))
      return {
        ...row,
        ft_amount: body.idUsers?.length > 0 ? users.reduce((sum: number, item: Row) => sum + (item.ft_amount_user || 0), 0) : row.ft_amount,
        category: row.pml_dim_category,
        subcategory: row.pml_dim_subcategory,
        transactionType: row.pml_dim_transaction_type?.ds_type ?? null,
        tag: row.pml_rel_transaction_tag[0]?.pml_dim_tag ?? null,
        users,
      }
    }),
  })
}

/** En el navegador, las rutas /api se contestan aquí mismo o se rechazan: ninguna llega al servidor. */
export function installPrueba() {
  if (typeof window === 'undefined' || (window as any).__prueba) return
  ;(window as any).__prueba = true
  // Sesión inventada también en el navegador, para que se guarde lo que va en la cuenta
  document.cookie = `sb-prueba-auth-token=${pruebaSession()}; path=/; max-age=86400; samesite=lax`
  const original = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin)
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return original(input, init)
    if (url.pathname === '/api/analytics/transactions') return analyticsRoute(JSON.parse(String(init?.body ?? '{}')))
    if (url.pathname === '/api/push/check') return json({ ok: true })
    // Claves inventadas: dejan ver la guía entera, pero no conectan con nada
    if (/^\/api\/(widget|pending)\/token$/.test(url.pathname)) return json({ token: init?.method === 'POST' ? 'clave-de-prueba' : null })
    return json({ error: 'Esto no funciona en la versión de prueba' }, 503)
  }
}
