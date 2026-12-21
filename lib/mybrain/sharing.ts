import type { SupabaseClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import type { Database } from '@/types/supabase'
import { getFamilyMembers, getUserFamilies } from '@/lib/family'
import { isMyBrainFamilyAllowed } from './access'

/** Secciones que se pueden compartir (Finance ya es de toda la familia). */
export type SharedSection = 'relojes' | 'inversiones' | 'ropa'

export type SectionSharing = {
  section: SharedSection
  userId: string
  /** De quién son los datos que se ven: por defecto, los propios. */
  ownerId: string
  ownerName: string
  /** true si se están viendo los datos de otra persona. */
  readOnly: boolean
  /** Los demás miembros de la familia y si dejan ver esta sección. */
  members: { id: string; name: string; shares: boolean }[]
  familyIds: string[]
  /** Si yo comparto esta sección. */
  isShared: boolean
}

/**
 * Quién comparte la sección y de quién hay que enseñar los datos.
 * `requested` es el ?ver= de la dirección; si esa persona no comparte, se vuelve a lo propio.
 * La base de datos aplica el mismo permiso (RLS): esto solo decide qué se pide.
 */
export async function getSectionSharing(
  supabase: SupabaseClient<Database>,
  userId: string,
  section: SharedSection,
  requested: string | string[] | undefined,
): Promise<SectionSharing> {
  const families = (await getUserFamilies(supabase, userId)).filter((f) => isMyBrainFamilyAllowed(f.id_family))
  const familyIds = families.map((f) => f.id_family)

  const [memberLists, shares] = await Promise.all([
    Promise.all(familyIds.map((id) => getFamilyMembers(supabase, id))),
    (supabase as unknown as SupabaseClient)
      .from('pml_cfg_section_share')
      .select('id_family, id_user')
      .eq('ds_section', section)
      .in('id_family', familyIds),
  ])
  // Sin la tabla (migración sin aplicar) todo sigue como antes: cada uno ve lo suyo.
  if (shares.error) console.error('No se ha podido leer quién comparte la sección:', shares.error.message)
  const rows = (shares.data ?? []) as { id_family: string; id_user: string }[]

  const members = new Map<string, SectionSharing['members'][number]>()
  if (!shares.error) {
    memberLists.flat().forEach((m) => {
      if (m.id_user === userId) return
      members.set(m.id_user, {
        id: m.id_user,
        name: m.ds_user?.split(' ')[0] || m.ds_email.split('@')[0],
        shares: rows.some((r) => r.id_user === m.id_user),
      })
    })
  }

  const wanted = typeof requested === 'string' && requested !== userId ? requested : null
  const owner = wanted ? members.get(wanted) : undefined
  if (wanted && !owner?.shares) redirect(`/mybrain/${section}`)

  return {
    section,
    userId,
    ownerId: owner?.id ?? userId,
    ownerName: owner?.name ?? '',
    readOnly: Boolean(owner),
    members: Array.from(members.values()).sort((a, b) => a.name.localeCompare(b.name, 'es')),
    familyIds,
    isShared: familyIds.length > 0 && familyIds.every((id) => rows.some((r) => r.id_user === userId && r.id_family === id)),
  }
}
