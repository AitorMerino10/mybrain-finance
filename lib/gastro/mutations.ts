import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { LISTS, TRIED, WANT } from './constants'
import { removePhotos, shrinkPhoto, uploadPhoto } from './photos'
import type { GastroConfig, GastroEntry, GastroItem, GastroKind, GastroListKey, GastroPhoto } from './types'

// Tablas fuera de los tipos generados.
const db = supabase as unknown as SupabaseClient

function check<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.code === '23505' ? 'Eso ya existe.' : result.error.message)
  return result.data as NonNullable<T>
}

const clean = (text: string | null | undefined) => text?.trim() || null

// ---------- Ajustes y listas ----------

/** Guarda cómo se usa Gastro y, si las listas están vacías, las estrena. */
export async function saveSpace(userId: string, config: GastroConfig) {
  check(await db.rpc('gastro_set_space', { p_family: config.familyId, p_cellar: config.cellar }))
  const query = db.from('pml_dim_gastro_option').select('id_option').limit(1)
  const existing = check(await (config.familyId ? query.eq('id_family', config.familyId) : query.eq('id_user', userId).is('id_family', null)))
  if (existing.length > 0) return
  check(
    await db
      .from('pml_dim_gastro_option')
      .insert(LISTS.flatMap((list) => list.defaults.map((ds_name, nu_order) => ({ id_family: config.familyId, ds_list: list.key, ds_name, nu_order })))),
  )
}

export async function addOption(config: GastroConfig, list: GastroListKey, name: string, order: number) {
  check(await db.from('pml_dim_gastro_option').insert({ id_family: config.familyId, ds_list: list, ds_name: name.trim(), nu_order: order }))
}

export async function renameOption(id: string, name: string) {
  check(await db.rpc('gastro_rename_option', { p_option: id, p_name: name.trim() }))
}

export async function deleteOption(id: string) {
  check(await db.from('pml_dim_gastro_option').delete().eq('id_option', id))
}

// ---------- Fichas ----------

export type ItemInput = Omit<GastroItem, 'id' | 'photos' | 'entries' | 'purchases'>

function itemRow(input: ItemInput) {
  return {
    ds_kind: input.kind,
    ds_name: input.name.trim(),
    ds_status: input.status,
    ds_type: clean(input.type),
    ds_country: clean(input.country),
    ds_tags: input.tags,
    ds_note: clean(input.note),
    ds_url: clean(input.url),
    ds_ingredients: clean(input.ingredients),
    ds_steps: clean(input.steps),
    ds_address: clean(input.address),
    ft_latitude: input.latitude,
    ft_longitude: input.longitude,
    ds_place_id: input.placeId,
    nu_price: input.price,
  }
}

export async function createItem(config: GastroConfig, input: ItemInput): Promise<string> {
  return check(await db.from('pml_dim_gastro_item').insert({ ...itemRow(input), id_family: config.familyId }).select('id_item').single()).id_item
}

export async function updateItem(id: string, input: ItemInput) {
  check(await db.from('pml_dim_gastro_item').update(itemRow(input)).eq('id_item', id))
}

/** Punto encontrado para una dirección escrita a mano. No pisa un sitio elegido ni una dirección que haya cambiado mientras. */
export async function saveItemPoint(id: string, address: string, point: { lat: number; lng: number; country: string | null }) {
  check(
    await db
      .from('pml_dim_gastro_item')
      .update({ ft_latitude: point.lat, ft_longitude: point.lng, ...(point.country ? { ds_country: point.country } : {}) })
      .eq('id_item', id)
      .eq('ds_address', address)
      .is('ft_latitude', null),
  )
}

export async function setItemStatus(id: string, status: string) {
  check(await db.from('pml_dim_gastro_item').update({ ds_status: status }).eq('id_item', id))
}

/** La primera vez que se apunta algo, deja de estar en «Queremos probar». */
async function markTried(itemId: string) {
  check(await db.from('pml_dim_gastro_item').update({ ds_status: TRIED }).eq('id_item', itemId).eq('ds_status', WANT))
}

export async function deleteItem(item: GastroItem) {
  // Las fotos primero: sin la ficha ya no habría permiso para borrarlas
  await removePhotos([...item.photos, ...item.entries.flatMap((entry) => entry.photos)].map((photo) => photo.path))
  check(await db.from('pml_dim_gastro_item').delete().eq('id_item', item.id))
}

// ---------- Fotos ----------

export async function addPhoto(itemId: string, entryId: string | null, file: File) {
  const body = await shrinkPhoto(file)
  const extension = body.type === 'image/png' ? 'png' : body.type === 'image/webp' ? 'webp' : /hei[cf]/.test(body.type) ? 'heic' : 'jpg'
  const path = `${itemId}/${crypto.randomUUID()}.${extension}`
  await uploadPhoto(path, body)
  try {
    check(await db.from('pml_dim_gastro_photo').insert({ id_item: itemId, id_entry: entryId, ds_path: path }))
  } catch (error) {
    await removePhotos([path]).catch(() => undefined)
    throw error
  }
}

export async function deletePhoto(photo: GastroPhoto) {
  check(await db.from('pml_dim_gastro_photo').delete().eq('id_photo', photo.id))
  await removePhotos([photo.path]).catch(() => undefined)
}

// ---------- Entradas y compras ----------

export async function createEntry(itemId: string, input: { date: string; cost?: number | null; purchaseId?: string | null }): Promise<string> {
  const id = check(
    await db
      .from('gnp_fct_gastro_entry')
      .insert({ id_item: itemId, dt_date: input.date, nu_cost: input.cost ?? null, id_purchase: input.purchaseId ?? null })
      .select('id_entry')
      .single(),
  ).id_entry
  await markTried(itemId)
  return id
}

export async function updateEntry(id: string, input: { date: string; cost: number | null }) {
  check(await db.from('gnp_fct_gastro_entry').update({ dt_date: input.date, nu_cost: input.cost }).eq('id_entry', id))
}

export async function saveOpinion(userId: string, itemId: string, entryId: string, rating: number | null, comment: string) {
  const table = db.from('gnp_fct_gastro_opinion')
  if (rating == null && !comment.trim()) {
    check(await table.delete().eq('id_entry', entryId).eq('id_user', userId))
    return
  }
  check(
    await table.upsert(
      { id_entry: entryId, id_item: itemId, id_user: userId, nu_rating: rating, ds_comment: clean(comment) },
      { onConflict: 'id_entry,id_user' },
    ),
  )
}

export async function deleteEntry(entry: GastroEntry) {
  await removePhotos(entry.photos.map((photo) => photo.path))
  check(await db.from('gnp_fct_gastro_entry').delete().eq('id_entry', entry.id))
}

export async function savePurchase(id: string | null, itemId: string, input: { date: string; bottles: number; price: number | null }): Promise<string> {
  const row = { dt_date: input.date, nu_bottles: input.bottles, nu_price: input.price }
  if (id) {
    check(await db.from('gnp_fct_gastro_purchase').update(row).eq('id_purchase', id))
    return id
  }
  return check(await db.from('gnp_fct_gastro_purchase').insert({ ...row, id_item: itemId }).select('id_purchase').single()).id_purchase
}

export async function deletePurchase(id: string) {
  check(await db.from('gnp_fct_gastro_purchase').delete().eq('id_purchase', id))
}

// ---------- Relación con Finance ----------

export type LinkTarget = { itemId: string; entryId: string } | { itemId: string; purchaseId: string }

export async function addLink(target: LinkTarget, transactionId: string, isFull: boolean) {
  check(
    await db.from('pml_rel_gastro_transaction').insert({
      id_item: target.itemId,
      id_entry: 'entryId' in target ? target.entryId : null,
      id_purchase: 'purchaseId' in target ? target.purchaseId : null,
      id_transaction: transactionId,
      is_full: isFull,
    }),
  )
}

export async function removeLink(id: string) {
  check(await db.from('pml_rel_gastro_transaction').delete().eq('id_link', id))
}

/** Gastos elegidos en un formulario. `linkId` vacío = todavía sin guardar. */
export type LinkDraft = { linkId: string | null; transactionId: string; isFull: boolean }

/** Deja los enlaces como están en el formulario. Se puede repetir si algo falla a medias. */
export async function syncLinks(target: LinkTarget, drafts: LinkDraft[]) {
  const [column, id] = 'entryId' in target ? ['id_entry', target.entryId] : ['id_purchase', target.purchaseId]
  const saved = check(await db.from('pml_rel_gastro_transaction').select('id_link, id_transaction, is_full').eq(column, id)) as {
    id_link: string
    id_transaction: string
    is_full: boolean
  }[]
  for (const link of saved) {
    const draft = drafts.find((item) => item.transactionId === link.id_transaction)
    if (!draft) await removeLink(link.id_link)
    else if (draft.isFull !== link.is_full) check(await db.from('pml_rel_gastro_transaction').update({ is_full: draft.isFull }).eq('id_link', link.id_link))
  }
  for (const draft of drafts) {
    if (!saved.some((link) => link.id_transaction === draft.transactionId)) await addLink(target, draft.transactionId, draft.isFull)
  }
}

// ---------- Desde un gasto de Finance ----------

/** Lo elegido en el formulario del gasto; se guarda cuando el gasto ya existe. */
export type GastroChoice = {
  kind: GastroKind
  /** null: ficha nueva con ese nombre */
  itemId: string | null
  name: string
  /** Una entrada que ya existe, una nueva con la fecha del gasto, o una compra de botellas */
  target: { entryId: string; date: string } | 'new' | { bottles: number }
  isFull: boolean
}

export type GastroChoicePlace = { address: string | null; latitude: number; longitude: number; placeId: string | null }

export async function applyChoice(
  config: GastroConfig,
  choice: GastroChoice,
  transaction: { id: string; date: string; amount: number; place: GastroChoicePlace | null },
) {
  const itemId =
    choice.itemId ??
    (await createItem(config, {
      kind: choice.kind,
      name: choice.name,
      status: WANT,
      type: null,
      country: null,
      tags: [],
      note: null,
      url: null,
      ingredients: null,
      steps: null,
      address: choice.kind === 'restaurant' ? transaction.place?.address ?? null : null,
      latitude: choice.kind === 'restaurant' ? transaction.place?.latitude ?? null : null,
      longitude: choice.kind === 'restaurant' ? transaction.place?.longitude ?? null : null,
      placeId: choice.kind === 'restaurant' ? transaction.place?.placeId ?? null : null,
      price: null,
    }))
  if (choice.target !== 'new' && 'bottles' in choice.target) {
    const { bottles } = choice.target
    // Si el ticket es solo de estas botellas, el precio sale solo
    const price = choice.isFull ? Math.round((transaction.amount / bottles) * 100) / 100 : null
    const purchaseId = await savePurchase(null, itemId, { date: transaction.date, bottles, price })
    await addLink({ itemId, purchaseId }, transaction.id, choice.isFull)
    return
  }
  const entryId = choice.target === 'new' ? await createEntry(itemId, { date: transaction.date }) : choice.target.entryId
  await addLink({ itemId, entryId }, transaction.id, choice.isFull)
}
