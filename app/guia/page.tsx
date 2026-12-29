import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import GuideWizard from '@/components/onboarding/GuideWizard'
import { getUserFamilies } from '@/lib/family'

/** Guía de primeros pasos a pantalla completa: sin menús, un paso cada vez. */
export default async function GuidePage({ searchParams }: { searchParams: { family?: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const families = await getUserFamilies(supabase, user.id)
  const idFamily = searchParams.family || families[0]?.id_family
  if (!idFamily || !families.find((family) => family.id_family === idFamily)) redirect('/unauthorized')

  return <GuideWizard key={idFamily} idFamily={idFamily} idUser={user.id} />
}
