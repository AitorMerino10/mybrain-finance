import { Suspense } from 'react'
import type { Viewport } from 'next'
import WatchesClient from '@/components/watches/WatchesClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { getWatchData } from '@/lib/watches/data'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#183A2B' }

export default async function RelojesPage() {
  const { supabase, user } = await requireMyBrainUser()

  let data
  try {
    data = await getWatchData(supabase, user.id)
  } catch (error) {
    // Tablas aún no creadas en Supabase.
    if ((error as { code?: string })?.code === '42P01' || (error as { code?: string })?.code === 'PGRST205') {
      return <MyBrainSetupNotice />
    }
    throw error
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600;700&display=swap"
      />
      <Suspense>
        <WatchesClient data={data} userId={user.id} />
      </Suspense>
    </>
  )
}
