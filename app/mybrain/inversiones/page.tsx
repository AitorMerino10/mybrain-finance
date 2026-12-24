import { Suspense } from 'react'
import type { Viewport } from 'next'
import { cookies } from 'next/headers'
import InvestmentsClient from '@/components/investments/InvestmentsClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import SectionPeople from '@/components/mybrain/SectionPeople'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { getSectionSharing } from '@/lib/mybrain/sharing'
import { getInvestmentData } from '@/lib/investments/data'
import { HIDDEN_COOKIE } from '@/lib/investments/hidden-cookie'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#0E1A2E' }

export default async function InversionesPage({ searchParams }: { searchParams: { ver?: string | string[] } }) {
  const { supabase, user } = await requireMyBrainUser()
  const sharing = await getSectionSharing(supabase, user.id, 'inversiones', searchParams.ver)

  let data
  try {
    data = await getInvestmentData(supabase, sharing.ownerId, { readOnly: sharing.readOnly })
  } catch (error) {
    // Tablas aún no creadas en Supabase.
    const code = (error as { code?: string })?.code
    if (code === '42P01' || code === 'PGRST205') {
      return <MyBrainSetupNotice />
    }
    throw error
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap" />
      <SectionPeople sharing={sharing} />
      <Suspense>
        <InvestmentsClient key={sharing.ownerId} data={data} userId={user.id} readOnly={sharing.readOnly} initialHidden={cookies().get(HIDDEN_COOKIE)?.value === '1'} />
      </Suspense>
    </>
  )
}
