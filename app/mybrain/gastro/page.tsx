import { Suspense } from 'react'
import type { Viewport } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import GastroClient from '@/components/gastro/GastroClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import { getFamilyMembers, getUserFamilies } from '@/lib/family'
import { getGastroData } from '@/lib/gastro/data'
import { isMyBrainFamilyAllowed } from '@/lib/mybrain/access'
import { requireMyBrainUser } from '@/lib/mybrain/auth'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#4A1218' }

export default async function GastroPage() {
  const { supabase, user } = await requireMyBrainUser()
  // requireMyBrainUser ya garantiza que hay una familia con acceso
  const family = (await getUserFamilies(supabase, user.id)).find((candidate) => isMyBrainFamilyAllowed(candidate.id_family))!
  const members = await getFamilyMembers(supabase, family.id_family)
  const names = Object.fromEntries(members.map((member) => [member.id_user, member.ds_user?.split(' ')[0] || member.ds_email.split('@')[0]]))

  let data
  try {
    data = await getGastroData(supabase as unknown as SupabaseClient, user.id, family.id_family)
  } catch (error) {
    // Tablas aún no creadas en Supabase.
    const code = (error as { code?: string })?.code
    if (code === '42P01' || code === 'PGRST205') {
      return (
        <div className="p-4">
          <MyBrainSetupNotice />
        </div>
      )
    }
    throw error
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=Young+Serif&display=swap" />
      <Suspense>
        <GastroClient data={data} userId={user.id} familyId={family.id_family} names={names} />
      </Suspense>
    </>
  )
}
