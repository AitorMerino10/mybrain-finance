import { Suspense } from 'react'
import type { Viewport } from 'next'
import FashionClient from '@/components/fashion/FashionClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import SectionPeople from '@/components/mybrain/SectionPeople'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { getSectionSharing } from '@/lib/mybrain/sharing'
import { getFashionData } from '@/lib/fashion/data'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#F2CFA5' }

export default async function RopaPage({ searchParams }: { searchParams: { ver?: string | string[] } }) {
  const { supabase, user } = await requireMyBrainUser()
  const sharing = await getSectionSharing(supabase, user.id, 'ropa', searchParams.ver)

  let data
  try {
    data = await getFashionData(supabase, sharing.ownerId, user.id)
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
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,500;6..96,600&family=Hanken+Grotesk:wght@400;500;600&display=swap"
      />
      <SectionPeople sharing={sharing} />
      <Suspense>
        <FashionClient key={sharing.ownerId} data={data} readOnly={sharing.readOnly} ownerId={sharing.ownerId} viewerId={user.id} ownerName={sharing.ownerName} />
      </Suspense>
    </>
  )
}
