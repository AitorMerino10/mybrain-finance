import MyBrainHomeClient from '@/components/mybrain/MyBrainHomeClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import { getUserFamilies } from '@/lib/family'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { isMissingMyBrainSchemaError } from '@/lib/mybrain/errors'
import {
  getEntryCountBySection,
  getSectionsForUser,
  mapSectionsToCards,
} from '@/lib/mybrain/sections'
import { getFinanceSystemSection, getInvestmentsSystemSection, getWatchesSystemSection } from '@/lib/mybrain/system-sections'

export default async function MyBrainPage() {
  const { supabase, user, userData } = await requireMyBrainUser()

  try {
    const [families, sections, entryCountBySection, watchBrands, investments] = await Promise.all([
      getUserFamilies(supabase, user.id),
      getSectionsForUser(supabase, user.id),
      getEntryCountBySection(supabase, user.id),
      supabase.from('pml_dim_watch_brand').select('id_brand', { count: 'exact', head: true }).eq('id_user', user.id),
      // Tabla fuera de los tipos generados: se consulta sin tipar.
      (supabase as unknown as import('@supabase/supabase-js').SupabaseClient)
        .from('pml_dim_inv_instrument')
        .select('id_instrument', { count: 'exact', head: true })
        .eq('id_user', user.id)
        .eq('is_watchlist', false),
    ])

    const cards = [
      getFinanceSystemSection(families),
      // Si las tablas de relojes aún no existen, no se muestra el nodo.
      ...(watchBrands.error ? [] : [getWatchesSystemSection(watchBrands.count ?? 0)]),
      ...(investments.error ? [] : [getInvestmentsSystemSection(investments.count ?? 0)]),
      ...mapSectionsToCards(sections, entryCountBySection),
    ]

    const firstName =
      userData?.ds_user?.split(' ')[0] || user.email?.split('@')[0] || 'Usuario'

    return <MyBrainHomeClient userId={user.id} sections={cards} firstName={firstName} />
  } catch (error) {
    if (isMissingMyBrainSchemaError(error)) {
      return <MyBrainSetupNotice />
    }

    throw error
  }
}
