import type { SupabaseClient } from '@supabase/supabase-js'
import { photoUrls } from './photos'
import type { GastroConfig, GastroData, GastroEntry, GastroExpense, GastroItem, GastroKind, GastroLink, GastroListKey, GastroPhoto } from './types'

const EXPENSE_COLUMNS =
  'id_transaction, ft_amount, dt_date, ds_comments, ds_place_name, pml_dim_category(ds_category), pml_dim_subcategory(ds_subcategory)'

export function toExpense(row: any): GastroExpense {
  const category = [row.pml_dim_category?.ds_category, row.pml_dim_subcategory?.ds_subcategory].filter(Boolean).join(' · ')
  const label = row.ds_place_name?.trim() || row.ds_comments?.trim() || category || 'Gasto'
  return { id: row.id_transaction, amount: Number(row.ft_amount) || 0, date: row.dt_date, label, detail: category }
}

function must<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error) throw result.error
  return result.data as NonNullable<T>
}

export async function getGastroConfig(client: SupabaseClient<any>, userId: string): Promise<GastroConfig | null> {
  const row = must(await client.from('pml_cfg_gastro').select('*').eq('id_user', userId).limit(1))[0]
  return row ? { familyId: row.id_family, cellar: row.is_cellar_enabled } : null
}

/** Las fichas que tocan: las de la familia si es común, o solo las propias. */
export async function getGastroData(client: SupabaseClient<any>, userId: string, familyId: string | null): Promise<GastroData> {
  const config = await getGastroConfig(client, userId)
  if (!config) {
    const common = familyId ? must(await client.from('pml_cfg_gastro').select('id_user').eq('id_family', familyId).limit(1)) : []
    return { config, familyHasCommon: common.length > 0, items: [], options: [] }
  }

  const mine = (table: string) => {
    const query = client.from(table).select('*')
    return config.familyId ? query.eq('id_family', config.familyId) : query.eq('id_user', userId).is('id_family', null)
  }
  const [itemRows, optionRows] = (
    await Promise.all([mine('pml_dim_gastro_item').order('dt_created', { ascending: false }), mine('pml_dim_gastro_option').order('nu_order').order('ds_name')])
  ).map(must) as any[][]

  // El RLS ya limita lo que cuelga de las fichas a las que se pueden ver; lo que no sea de estas se descarta al agrupar
  const [entryRows, opinionRows, photoRows, purchaseRows, linkRows] = (
    await Promise.all([
      client.from('gnp_fct_gastro_entry').select('*').order('dt_date', { ascending: false }).order('dt_created', { ascending: false }),
      client.from('gnp_fct_gastro_opinion').select('*').order('dt_updated'),
      client.from('pml_dim_gastro_photo').select('*').order('dt_created'),
      client.from('gnp_fct_gastro_purchase').select('*').order('dt_date').order('dt_created'),
      client.from('pml_rel_gastro_transaction').select(`*, gnp_fct_transactions(${EXPENSE_COLUMNS})`).order('dt_created'),
    ])
  ).map(must) as any[][]

  const itemIds = new Set(itemRows.map((row) => row.id_item))
  const photos = photoRows.filter((row) => itemIds.has(row.id_item))
  const urls = await photoUrls(client, photos.map((row) => row.ds_path))
  const toPhoto = (row: any): GastroPhoto => ({ id: row.id_photo, entryId: row.id_entry, path: row.ds_path, url: urls.get(row.ds_path) ?? null })
  const linksOf = (column: 'id_entry' | 'id_purchase', id: string): GastroLink[] =>
    linkRows
      .filter((row) => row[column] === id && row.gnp_fct_transactions)
      .map((row) => ({ id: row.id_link, isFull: row.is_full, expense: toExpense(row.gnp_fct_transactions) }))

  const items = itemRows.map(
    (row): GastroItem => ({
      id: row.id_item,
      kind: row.ds_kind as GastroKind,
      name: row.ds_name,
      status: row.ds_status,
      type: row.ds_type,
      country: row.ds_country,
      tags: row.ds_tags ?? [],
      note: row.ds_note,
      url: row.ds_url,
      ingredients: row.ds_ingredients,
      steps: row.ds_steps,
      address: row.ds_address,
      latitude: row.ft_latitude,
      longitude: row.ft_longitude,
      placeId: row.ds_place_id,
      price: row.nu_price == null ? null : Number(row.nu_price),
      photos: photos.filter((photo) => photo.id_item === row.id_item && !photo.id_entry).map(toPhoto),
      entries: entryRows
        .filter((entry) => entry.id_item === row.id_item)
        .map(
          (entry): GastroEntry => ({
            id: entry.id_entry,
            date: entry.dt_date,
            cost: entry.nu_cost == null ? null : Number(entry.nu_cost),
            purchaseId: entry.id_purchase,
            opinions: opinionRows
              .filter((opinion) => opinion.id_entry === entry.id_entry)
              .map((opinion) => ({ userId: opinion.id_user, rating: opinion.nu_rating, comment: opinion.ds_comment })),
            photos: photos.filter((photo) => photo.id_entry === entry.id_entry).map(toPhoto),
            links: linksOf('id_entry', entry.id_entry),
          }),
        ),
      purchases: purchaseRows
        .filter((purchase) => purchase.id_item === row.id_item)
        .map((purchase) => ({
          id: purchase.id_purchase,
          date: purchase.dt_date,
          bottles: purchase.nu_bottles,
          price: purchase.nu_price == null ? null : Number(purchase.nu_price),
          links: linksOf('id_purchase', purchase.id_purchase),
        })),
    }),
  )

  return {
    config,
    familyHasCommon: Boolean(config.familyId),
    items,
    options: optionRows.map((row) => ({ id: row.id_option, list: row.ds_list as GastroListKey, name: row.ds_name, order: row.nu_order })),
  }
}

/** Gastos de la familia entre dos fechas, para elegir con cuál se relaciona. */
export async function findExpenses(client: SupabaseClient<any>, familyId: string, from: string, to: string): Promise<GastroExpense[]> {
  const rows = must(
    await client
      .from('gnp_fct_transactions')
      .select(`${EXPENSE_COLUMNS}, pml_dim_transaction_type!inner(ds_type)`)
      .eq('id_family', familyId)
      .eq('pml_dim_transaction_type.ds_type', 'Expense')
      .gte('dt_date', from)
      .lte('dt_date', to)
      .order('dt_date', { ascending: false })
      .limit(400),
  ) as any[]
  return rows.map(toExpense)
}

export async function getExpense(client: SupabaseClient<any>, id: string): Promise<GastroExpense> {
  return toExpense(must(await client.from('gnp_fct_transactions').select(EXPENSE_COLUMNS).eq('id_transaction', id).single()))
}
