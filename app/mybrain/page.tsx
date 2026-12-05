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
import { getFinanceSystemSection, getWatchesSystemSection } from '@/lib/mybrain/system-sections'

export default async function MyBrainPage() {
  const { supabase, user, userData } = await requireMyBrainUser()

  try {
    const [families, sections, entryCountBySection, watchBrands] = await Promise.all([
      getUserFamilies(supabase, user.id),
      getSectionsForUser(supabase, user.id),
      getEntryCountBySection(supabase, user.id),
      supabase.from('pml_dim_watch_brand').select('id_brand', { count: 'exact', head: true }).eq('id_user', user.id),
    ])

    const cards = [
      getFinanceSystemSection(families),
      // Si las tablas de relojes aún no existen, no se muestra el nodo.
      ...(watchBrands.error ? [] : [getWatchesSystemSection(watchBrands.count ?? 0)]),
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
