import { ENHANCED_SUFFIX } from './enhance'
import { supabase } from '@/lib/supabase'
import { WATCH_PHOTO_BUCKET } from './constants'

/** Si algo tarda demasiado (mala conexión, sesión colgada), avisa en vez de quedarse en "Guardando…". */
export function withTimeout<T>(promise: Promise<T>, ms = 25000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Está tardando demasiado. Revisa la conexión y vuelve a probar.')), ms)
    promise.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

function check<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message)
  return result.data as NonNullable<T>
}

export type BrandInput = {
  name: string
  countryCode: string | null
  type: string | null
  minPrice: number | null
  note: string | null
  url: string | null
  photoPath?: string | null
}

export type ModelInput = {
  brandId: string
  name: string
  reference: string | null
  price: number | null
  currency: string
  movement: string | null
  frequencyHz: number | null
  year: number | null
  diameterMm: number | null
  note: string | null
  url: string | null
  isOwned: boolean
  photoPath?: string | null
  /** Ficha técnica: solo se guarda si viene */
  specs?: import('./types').WatchSpecs
  /** true si el precio se ha cambiado a mano: se borra la fuente guardada */
  priceEdited?: boolean
}

const clean = (v: string | null | undefined) => {
  const t = (v ?? '').trim()
  return t.length ? t : null
}

function brandRow(input: BrandInput) {
  const row: Record<string, unknown> = {
    ds_name: input.name.trim(),
    ds_country_code: input.countryCode,
    ds_type: input.type,
    nu_min_price: input.minPrice,
    ds_note: clean(input.note),
    ds_url: clean(input.url),
  }
  if (input.photoPath !== undefined) row.ds_photo_path = input.photoPath
  return row
}

function modelRow(input: ModelInput) {
  const row: Record<string, unknown> = {
    id_brand: input.brandId,
    ds_name: input.name.trim(),
    ds_reference: clean(input.reference),
    nu_price: input.price,
    ds_currency: input.currency,
    ds_movement: input.movement,
    nu_frequency_hz: input.frequencyHz,
    nu_year: input.year,
    nu_diameter_mm: input.diameterMm,
    ds_note: clean(input.note),
    ds_url: clean(input.url),
    is_owned: input.isOwned,
  }
  if (input.photoPath !== undefined) row.ds_photo_path = input.photoPath
  if (input.priceEdited) {
    row.ds_price_source = null
    row.dt_price_checked = null
  }
  if (input.specs) {
    row.ds_caliber = clean(input.specs.caliber)
    row.nu_power_reserve_h = input.specs.powerReserveH
    row.nu_thickness_mm = input.specs.thicknessMm
    row.nu_lug_width_mm = input.specs.lugWidthMm
    row.nu_water_resistance_m = input.specs.waterResistanceM
    row.ds_case_material = clean(input.specs.caseMaterial)
    row.ds_crystal = clean(input.specs.crystal)
  }
  return row
}

export async function saveBrand(id: string | null, input: BrandInput, tagIds: string[]) {
  let brandId = id
  if (brandId) {
    check(await supabase.from('pml_dim_watch_brand').update(brandRow(input)).eq('id_brand', brandId))
  } else {
    const data = check(
      await supabase.from('pml_dim_watch_brand').insert(brandRow(input) as never).select('id_brand').single(),
    )
    brandId = data.id_brand
  }
  check(await supabase.from('pml_rel_watch_brand_tag').delete().eq('id_brand', brandId))
  if (tagIds.length) {
    check(await supabase.from('pml_rel_watch_brand_tag').insert(tagIds.map((id_tag) => ({ id_brand: brandId!, id_tag }))))
  }
  return brandId
}

export async function saveModel(id: string | null, input: ModelInput, tagIds: string[]) {
  let modelId = id
  if (modelId) {
    check(await supabase.from('pml_dim_watch_model').update(modelRow(input)).eq('id_model', modelId))
  } else {
    const data = check(
      await supabase.from('pml_dim_watch_model').insert(modelRow(input) as never).select('id_model').single(),
    )
    modelId = data.id_model
  }
  check(await supabase.from('pml_rel_watch_model_tag').delete().eq('id_model', modelId))
  if (tagIds.length) {
    check(await supabase.from('pml_rel_watch_model_tag').insert(tagIds.map((id_tag) => ({ id_model: modelId!, id_tag }))))
  }
  return modelId
}

export async function deleteBrand(id: string) {
  check(await supabase.from('pml_dim_watch_brand').delete().eq('id_brand', id))
}

export async function deleteModel(id: string) {
  check(await supabase.from('pml_dim_watch_model').delete().eq('id_model', id))
}

export async function setModelOwned(id: string, owned: boolean) {
  check(await supabase.from('pml_dim_watch_model').update({ is_owned: owned }).eq('id_model', id))
}

/** Busca entre tus marcas por nombre (sin distinguir mayúsculas) o la crea. */
export async function findOrCreateBrand(userId: string, input: BrandInput) {
  const name = input.name.trim()
  const existing = check(
    await supabase.from('pml_dim_watch_brand').select('id_brand').eq('id_user', userId).ilike('ds_name', name.replace(/[%_]/g, '\\$&')).limit(1),
  )
  if (existing && existing.length > 0) return { id: existing[0].id_brand, created: false }
  const id = await saveBrand(null, input, [])
  return { id, created: true }
}

export async function createTag(kind: 'style' | 'complication', name: string) {
  const data = check(
    await supabase.from('pml_dim_watch_tag').insert({ ds_kind: kind, ds_name: name.trim() } as never).select('id_tag').single(),
  )
  return data.id_tag
}

/** Reduce la foto (lado largo 1600 px, JPEG) para que cargue rápido. Si falla, sube la original. */
async function shrinkImage(file: File): Promise<Blob> {
  // Los PNG (fotos mejoradas, sin fondo) se dejan tal cual para no perder la transparencia.
  if (typeof window === 'undefined' || !file.type.startsWith('image/') || file.type === 'image/png' || file.size < 400_000) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

export async function uploadWatchPhoto(userId: string, file: File) {
  const body = await shrinkImage(file)
  const isJpeg = body !== file
  const ext = isJpeg ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const enhanced = file.name.startsWith('reloj-') && file.type === 'image/png'
  const path = enhanced ? `${userId}/${crypto.randomUUID()}${ENHANCED_SUFFIX}` : `${userId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(WATCH_PHOTO_BUCKET).upload(path, body, {
    contentType: isJpeg ? 'image/jpeg' : file.type || 'image/jpeg',
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return path
}

export async function removeWatchPhoto(path: string) {
  await supabase.storage.from(WATCH_PHOTO_BUCKET).remove([path])
}

export async function createList(name: string, order: number) {
  const data = check(
    await supabase.from('pml_dim_watch_list').insert({ ds_name: name.trim(), nu_order: order } as never).select('id_list').single(),
  )
  return data.id_list
}

export async function renameList(id: string, name: string) {
  check(await supabase.from('pml_dim_watch_list').update({ ds_name: name.trim() }).eq('id_list', id))
}

export async function deleteList(id: string) {
  check(await supabase.from('pml_dim_watch_list').delete().eq('id_list', id))
}

export async function addToList(listId: string, target: { brandId?: string; modelId?: string }, position: number) {
  check(
    await supabase.from('pml_rel_watch_list_item').insert({
      id_list: listId,
      id_brand: target.brandId ?? null,
      id_model: target.modelId ?? null,
      nu_position: position,
    } as never),
  )
}

export async function removeListItem(itemId: string) {
  check(await supabase.from('pml_rel_watch_list_item').delete().eq('id_item', itemId))
}

export async function reorderList(itemIds: string[]) {
  await Promise.all(
    itemIds.map((id, index) =>
      supabase.from('pml_rel_watch_list_item').update({ nu_position: index }).eq('id_item', id).then(check),
    ),
  )
}

export async function saveResource(
  id: string | null,
  input: { name: string; kind: string; note: string | null; url: string | null },
) {
  const row = { ds_name: input.name.trim(), ds_kind: input.kind, ds_note: clean(input.note), ds_url: clean(input.url) }
  if (id) check(await supabase.from('pml_dim_watch_resource').update(row).eq('id_resource', id))
  else check(await supabase.from('pml_dim_watch_resource').insert(row as never))
}

export async function deleteResource(id: string) {
  check(await supabase.from('pml_dim_watch_resource').delete().eq('id_resource', id))
}

/** Cambia solo la foto de un modelo (y borra la anterior). */
export async function replaceModelPhoto(modelId: string, oldPath: string | null, newPath: string) {
  check(await supabase.from('pml_dim_watch_model').update({ ds_photo_path: newPath }).eq('id_model', modelId))
  if (oldPath) await removeWatchPhoto(oldPath)
}
