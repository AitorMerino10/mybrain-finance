import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { cleanUrl, toFashionColor } from './constants'
import type { BrandInput, FashionCategory, FashionColor, FashionSuggestion, StoreInput } from './types'

// Tablas fuera de los tipos generados.
const db = supabase as unknown as SupabaseClient

type Result<T> = { data: T; error: { message: string; code?: string } | null }

function check<T>(result: Result<T>, duplicate = 'Ya existe algo con ese nombre'): NonNullable<T> {
  if (result.error) throw new Error(result.error.code === '23505' ? duplicate : result.error.message)
  return result.data as NonNullable<T>
}

const clean = (v: string | null | undefined) => (v ?? '').trim() || null

function storeRow(s: StoreInput) {
  return {
    ds_address: clean(s.address),
    ds_city: s.city.trim(),
    ds_country_code: s.countryCode,
    ds_place_id: s.placeId,
    ft_latitude: s.latitude,
    ft_longitude: s.longitude,
    // Si aún no tiene punto en el mapa, se buscará al abrirlo.
    dt_geocoded: s.latitude != null ? new Date().toISOString() : null,
    ds_note: clean(s.note),
  }
}

/** Guarda la marca con sus categorías y tiendas (las que ya no están en la lista se borran). */
export async function saveBrand(id: string | null, input: BrandInput) {
  const row = {
    ds_name: input.name.trim(),
    ds_price_tiers: input.priceTiers,
    ds_note: clean(input.note),
    ds_url: cleanUrl(input.url),
  }
  const duplicate = 'Ya tienes una marca con ese nombre'
  let brandId = id
  if (brandId) {
    check(await db.from('pml_dim_fashion_brand').update(row).eq('id_brand', brandId), duplicate)
  } else {
    brandId = check(await db.from('pml_dim_fashion_brand').insert(row).select('id_brand').single(), duplicate).id_brand as string
  }

  const [links, stores] = await Promise.all([
    db.from('pml_rel_fashion_brand_category').select('id_category').eq('id_brand', brandId),
    db.from('pml_dim_fashion_store').select('id_store').eq('id_brand', brandId),
  ])
  const oldLinks = check(links).map((r) => r.id_category as string)
  const oldStores = check(stores).map((r) => r.id_store as string)

  const addLinks = input.categoryIds.filter((c) => !oldLinks.includes(c))
  if (addLinks.length) {
    check(await db.from('pml_rel_fashion_brand_category').insert(addLinks.map((c) => ({ id_brand: brandId, id_category: c }))))
  }
  const dropLinks = oldLinks.filter((c) => !input.categoryIds.includes(c))
  if (dropLinks.length) {
    check(await db.from('pml_rel_fashion_brand_category').delete().eq('id_brand', brandId).in('id_category', dropLinks))
  }

  for (const store of input.stores) {
    if (store.id) check(await db.from('pml_dim_fashion_store').update(storeRow(store)).eq('id_store', store.id))
    else check(await db.from('pml_dim_fashion_store').insert({ ...storeRow(store), id_brand: brandId }))
  }
  const dropStores = oldStores.filter((s) => !input.stores.some((x) => x.id === s))
  if (dropStores.length) check(await db.from('pml_dim_fashion_store').delete().in('id_store', dropStores))
  return brandId
}

export async function deleteBrand(id: string) {
  check(await db.from('pml_dim_fashion_brand').delete().eq('id_brand', id))
}

export async function createCategories(items: { name: string; color: FashionColor; order: number }[]): Promise<FashionCategory[]> {
  const rows = check(
    await db
      .from('pml_dim_fashion_category')
      .insert(items.map((c) => ({ ds_name: c.name.trim(), ds_color: c.color, nu_order: c.order })))
      .select('id_category, ds_name, ds_color, nu_order'),
    'Ya tienes una categoría con ese nombre',
  )
  return rows.map((c) => ({ id: c.id_category, name: c.ds_name, color: toFashionColor(c.ds_color), order: c.nu_order }))
}

export async function updateCategory(id: string, name: string, color: FashionColor) {
  check(
    await db.from('pml_dim_fashion_category').update({ ds_name: name.trim(), ds_color: color }).eq('id_category', id),
    'Ya tienes una categoría con ese nombre',
  )
}

/** Quita la categoría; las marcas que la tenían se conservan. */
export async function deleteCategory(id: string) {
  check(await db.from('pml_dim_fashion_category').delete().eq('id_category', id))
}

/** Guarda una marca recomendada entre las propias, con todo lo que se sabe de ella. Devuelve su id. */
export async function saveSuggestion(s: FashionSuggestion) {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Vuelve a entrar en la app')
  // Las categorías son las de quien guarda, aunque la recomendación venga de la ropa de otra persona
  const own = check(await db.from('pml_dim_fashion_category').select('id_category, ds_name').eq('id_user', auth.user.id))
  return saveBrand(null, {
    name: s.name,
    url: s.url,
    priceTiers: s.priceTiers.slice(0, 1),
    note: null,
    categoryIds: own.filter((c) => s.categories.includes(c.ds_name)).map((c) => c.id_category as string),
    stores: s.city ? [{ id: null, address: s.address, city: s.city, countryCode: 'ES', placeId: null, latitude: null, longitude: null, note: null }] : [],
  })
}

export async function setSuggestionStatus(id: string, status: 'saved' | 'dismissed') {
  check(await db.from('pml_dim_fashion_suggestion').update({ ds_status: status }).eq('id_suggestion', id))
}

/** Guarda el punto encontrado para una dirección (o que no se encontró, para no repetir la búsqueda). */
export async function saveStorePoint(id: string, point: { latitude: number; longitude: number } | null) {
  check(
    await db
      .from('pml_dim_fashion_store')
      .update({ ft_latitude: point?.latitude ?? null, ft_longitude: point?.longitude ?? null, dt_geocoded: new Date().toISOString() })
      .eq('id_store', id),
  )
}
