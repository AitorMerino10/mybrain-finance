import type { SupabaseClient } from '@supabase/supabase-js'
import { toPriceTiers } from './constants'
import type { FashionData, FashionStore, SuggestionStatus } from './types'

/** Las tablas de ropa no están en los tipos generados: se consultan sin tipar. */
export async function getFashionData(client: unknown, ownerId: string, viewerId: string): Promise<FashionData> {
  const db = client as SupabaseClient
  const [categories, brands, links, stores, suggestions] = await Promise.all([
    db.from('pml_dim_fashion_category').select('*').eq('id_user', ownerId).order('nu_order').order('dt_created'),
    db.from('pml_dim_fashion_brand').select('*').eq('id_user', ownerId),
    db.from('pml_rel_fashion_brand_category').select('id_brand, id_category').eq('id_user', ownerId),
    db.from('pml_dim_fashion_store').select('*').eq('id_user', ownerId).order('dt_created').order('id_store'),
    db
      .from('pml_dim_fashion_suggestion')
      .select('*')
      .eq('id_user', viewerId)
      .order('dt_created', { ascending: false }),
  ])
  for (const result of [categories, brands, links, stores, suggestions]) {
    if (result.error) throw result.error
  }

  const categoryIds = new Map<string, string[]>()
  links.data!.forEach((r) => categoryIds.set(r.id_brand, [...(categoryIds.get(r.id_brand) ?? []), r.id_category]))

  const storesByBrand = new Map<string, FashionStore[]>()
  stores.data!.forEach((s) => {
    const store: FashionStore = {
      id: s.id_store,
      brandId: s.id_brand,
      address: s.ds_address,
      city: s.ds_city,
      countryCode: s.ds_country_code,
      placeId: s.ds_place_id,
      latitude: s.ft_latitude,
      longitude: s.ft_longitude,
      geocoded: s.dt_geocoded != null,
      note: s.ds_note,
    }
    storesByBrand.set(store.brandId, [...(storesByBrand.get(store.brandId) ?? []), store])
  })

  return {
    categories: categories.data!.map((c) => ({ id: c.id_category, name: c.ds_name, order: c.nu_order })),
    brands: brands
      .data!.map((b) => ({
        id: b.id_brand as string,
        name: b.ds_name as string,
        priceTiers: toPriceTiers(b.ds_price_tiers),
        note: b.ds_note as string | null,
        url: b.ds_url as string | null,
        categoryIds: categoryIds.get(b.id_brand) ?? [],
        stores: storesByBrand.get(b.id_brand) ?? [],
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
    suggestions: suggestions.data!.map((s) => ({
      id: s.id_suggestion,
      status: s.ds_status as SuggestionStatus,
      createdAt: s.dt_created as string,
      name: s.ds_name,
      reason: s.ds_reason,
      url: s.ds_url,
      priceTiers: toPriceTiers(s.ds_price_tiers),
      categories: Array.isArray(s.js_categories) ? s.js_categories.filter((c: unknown): c is string => typeof c === 'string') : [],
      city: s.ds_city,
      address: s.ds_address,
    })),
  }
}
