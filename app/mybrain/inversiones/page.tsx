import { Suspense } from 'react'
import type { Viewport } from 'next'
import InvestmentsClient from '@/components/investments/InvestmentsClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { getInvestmentData } from '@/lib/investments/data'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#121418' }

export default async function InversionesPage() {
  const { supabase, user } = await requireMyBrainUser()

  let data
  try {
    data = await getInvestmentData(supabase, user.id)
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
      <Suspense>
        <InvestmentsClient data={data} userId={user.id} />
      </Suspense>
    </>
  )
}
