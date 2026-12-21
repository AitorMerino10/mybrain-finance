import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { SharedSection } from './sharing'

// Tabla fuera de los tipos generados.
const db = supabase as unknown as SupabaseClient

/** Empieza o deja de compartir una sección propia con la familia (solo lectura). */
export async function setSectionShared(section: SharedSection, userId: string, familyIds: string[], shared: boolean) {
  const table = db.from('pml_cfg_section_share')
  const { error } = shared
    ? await table.upsert(
        familyIds.map((id_family) => ({ id_family, id_user: userId, ds_section: section })),
        { onConflict: 'id_family,id_user,ds_section', ignoreDuplicates: true },
      )
    : await table.delete().eq('id_user', userId).eq('ds_section', section)
  if (error) throw new Error(error.message)
}

/** Dirección de una pestaña sin perder de quién se están viendo los datos (?ver=). */
export function tabUrl(pathname: string, tab: string | null) {
  const params = new URLSearchParams(window.location.search)
  if (tab) params.set('tab', tab)
  else params.delete('tab')
  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}
