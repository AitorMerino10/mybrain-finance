import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { WATCH_PHOTO_BUCKET } from './constants'
import type { WatchData, WatchList } from './types'

type Client = SupabaseClient<Database>

export async function getWatchData(supabase: Client, userId: string, { readOnly = false } = {}): Promise<WatchData> {
  const [brands, models, tags, brandTags, modelTags, lists, items, resources] = await Promise.all([
    supabase.from('pml_dim_watch_brand').select('*').eq('id_user', userId).order('ds_name'),
    supabase.from('pml_dim_watch_model').select('*').eq('id_user', userId).order('dt_created', { ascending: false }),
    supabase.from('pml_dim_watch_tag').select('*').eq('id_user', userId).order('ds_name'),
    supabase.from('pml_rel_watch_brand_tag').select('*').eq('id_user', userId),
    supabase.from('pml_rel_watch_model_tag').select('*').eq('id_user', userId),
    supabase.from('pml_dim_watch_list').select('*').eq('id_user', userId).order('nu_order').order('dt_created'),
    supabase.from('pml_rel_watch_list_item').select('*').eq('id_user', userId).order('nu_position'),
    supabase.from('pml_dim_watch_resource').select('*').eq('id_user', userId).order('ds_name'),
  ])

  for (const result of [brands, models, tags, brandTags, modelTags, lists, items, resources]) {
    if (result.error) throw result.error
  }

  // Fotos apuntadas como enlace (https://…): se copian una vez a tu carpeta privada.
  if (!readOnly) await importLinkedPhotos(supabase, userId, models.data ?? [])

  const paths = [
    ...(brands.data ?? []).map((b) => b.ds_photo_path),
    ...(models.data ?? []).map((m) => m.ds_photo_path),
  ].filter((p): p is string => !!p && !isLink(p))

  const urlByPath = new Map<string, string>()
  if (paths.length > 0) {
    const { data } = await supabase.storage.from(WATCH_PHOTO_BUCKET).createSignedUrls(paths, 60 * 60 * 6)
    data?.forEach((entry) => {
      if (entry.path && entry.signedUrl) urlByPath.set(entry.path, entry.signedUrl)
    })
  }

  const tagsByBrand = new Map<string, string[]>()
  ;(brandTags.data ?? []).forEach((r) => tagsByBrand.set(r.id_brand, [...(tagsByBrand.get(r.id_brand) ?? []), r.id_tag]))
  const tagsByModel = new Map<string, string[]>()
  ;(modelTags.data ?? []).forEach((r) => tagsByModel.set(r.id_model, [...(tagsByModel.get(r.id_model) ?? []), r.id_tag]))

  const listMap = new Map<string, WatchList>()
  ;(lists.data ?? []).forEach((l) =>
    listMap.set(l.id_list, { id: l.id_list, name: l.ds_name, isRanked: l.is_ranked, order: l.nu_order, items: [] }),
  )
  ;(items.data ?? []).forEach((i) => {
    listMap.get(i.id_list)?.items.push({
      id: i.id_item,
      listId: i.id_list,
      brandId: i.id_brand,
      modelId: i.id_model,
      position: i.nu_position,
      note: i.ds_note,
    })
  })

  return {
    brands: (brands.data ?? []).map((b) => ({
      id: b.id_brand,
      name: b.ds_name,
      countryCode: b.ds_country_code,
      type: (b.ds_type as 'classic' | 'microbrand' | null) ?? null,
      minPrice: (b as { nu_min_price?: number | null }).nu_min_price ?? null,
      note: b.ds_note,
      url: b.ds_url,
      photoPath: b.ds_photo_path,
      photoUrl: b.ds_photo_path ? urlByPath.get(b.ds_photo_path) ?? null : null,
      tagIds: tagsByBrand.get(b.id_brand) ?? [],
    })),
    models: (models.data ?? []).map((m) => ({
      id: m.id_model,
      brandId: m.id_brand,
      name: m.ds_name,
      reference: m.ds_reference,
      price: m.nu_price,
      currency: m.ds_currency,
      movement: m.ds_movement,
      frequencyHz: m.nu_frequency_hz,
      year: m.nu_year,
      diameterMm: m.nu_diameter_mm,
      specs: {
        caliber: m.ds_caliber ?? null,
        powerReserveH: m.nu_power_reserve_h ?? null,
        thicknessMm: m.nu_thickness_mm ?? null,
        lugWidthMm: m.nu_lug_width_mm ?? null,
        waterResistanceM: m.nu_water_resistance_m ?? null,
        caseMaterial: m.ds_case_material ?? null,
        crystal: m.ds_crystal ?? null,
      },
      priceSource: m.ds_price_source ?? null,
      priceCheckedAt: m.dt_price_checked ?? null,
      note: m.ds_note,
      url: m.ds_url,
      photoPath: m.ds_photo_path,
      photoUrl: m.ds_photo_path ? (isLink(m.ds_photo_path) ? m.ds_photo_path : urlByPath.get(m.ds_photo_path) ?? null) : null,
      isOwned: m.is_owned,
      tagIds: tagsByModel.get(m.id_model) ?? [],
    })),
    tags: (tags.data ?? []).map((t) => ({ id: t.id_tag, kind: t.ds_kind as 'style' | 'complication', name: t.ds_name })),
    lists: Array.from(listMap.values()),
    resources: (resources.data ?? []).map((r) => ({ id: r.id_resource, name: r.ds_name, kind: r.ds_kind, note: r.ds_note, url: r.ds_url })),
  }
}

const isLink = (p: string) => /^https:\/\//i.test(p)

/** Solo hosts públicos (nada de localhost, IPs ni redes internas). */
function isPublicHost(raw: string) {
  try {
    const host = new URL(raw).hostname.toLowerCase()
    return !(host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || /^(\d+\.){3}\d+$/.test(host) || host.includes(':'))
  } catch {
    return false
  }
}

/**
 * Si un modelo tiene como foto un enlace https, descarga la imagen, la sube al
 * almacenamiento privado y deja guardada la ruta. Si falla, se sigue mostrando el enlace.
 */
async function importLinkedPhotos(
  supabase: Client,
  userId: string,
  models: { id_model: string; ds_photo_path: string | null }[],
) {
  const pending = models.filter((m) => m.ds_photo_path && isLink(m.ds_photo_path) && isPublicHost(m.ds_photo_path))
  await Promise.all(
    pending.map(async (m) => {
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 8000)
        const res = await fetch(m.ds_photo_path as string, {
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mybrain-watches/1.0)', Accept: 'image/*' },
        }).finally(() => clearTimeout(timer))
        const type = res.headers.get('content-type') ?? ''
        if (!res.ok || !type.startsWith('image/')) return
        const bytes = await res.arrayBuffer()
        if (bytes.byteLength === 0 || bytes.byteLength > 8 * 1024 * 1024) return
        const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'
        const path = `${userId}/${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage.from(WATCH_PHOTO_BUCKET).upload(path, bytes, { contentType: type, upsert: false })
        if (error) return
        const { error: updateError } = await supabase.from('pml_dim_watch_model').update({ ds_photo_path: path }).eq('id_model', m.id_model)
        if (updateError) {
          await supabase.storage.from(WATCH_PHOTO_BUCKET).remove([path])
          return
        }
        m.ds_photo_path = path
      } catch {
        // Se queda el enlace; se reintenta en la próxima carga.
      }
    }),
  )
}
