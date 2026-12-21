import { Suspense } from 'react'
import type { Viewport } from 'next'
import FashionClient from '@/components/fashion/FashionClient'
import MyBrainSetupNotice from '@/components/mybrain/MyBrainSetupNotice'
import { requireMyBrainUser } from '@/lib/mybrain/auth'
import { getFashionData } from '@/lib/fashion/data'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#F9E4E6' }

export default async function RopaPage() {
  const { supabase, user } = await requireMyBrainUser()

  let data
  try {
    data = await getFashionData(supabase, user.id)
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
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500;1,600&family=Jost:wght@400;500&display=swap"
      />
      <Suspense>
        <FashionClient data={data} />
      </Suspense>
    </>
  )
}
