import { Suspense } from 'react'
import type { Viewport } from 'next'
import WatchesClient from '@/components/watches/WatchesClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import SectionPeople from '@/components/mybrain/SectionPeople'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { getSectionSharing } from '@/lib/mybrain/sharing'
import { getWatchData } from '@/lib/watches/data'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#183A2B' }

export default async function RelojesPage({ searchParams }: { searchParams: { ver?: string | string[] } }) {
  const { supabase, user } = await requireMyBrainUser()
  const sharing = await getSectionSharing(supabase, user.id, 'relojes', searchParams.ver)

  let data
  try {
    data = await getWatchData(supabase, sharing.ownerId, { readOnly: sharing.readOnly })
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
        href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap"
      />
      <SectionPeople sharing={sharing} />
      <Suspense>
        <WatchesClient key={sharing.ownerId} data={data} userId={user.id} readOnly={sharing.readOnly} />
      </Suspense>
    </>
  )
}
