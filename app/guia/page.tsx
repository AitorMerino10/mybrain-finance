import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import GuideWizard from '@/components/onboarding/GuideWizard'
import { GUIDE_STEPS } from '@/lib/onboarding'
import { getUserFamilies } from '@/lib/family'

/** Guía de primeros pasos a pantalla completa: sin menús, un paso cada vez. */
export default async function GuidePage({ searchParams }: { searchParams: { family?: string; paso?: string; repaso?: string } }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const families = await getUserFamilies(supabase, user.id)
  const idFamily = searchParams.family || families[0]?.id_family
  if (!idFamily || !families.find((family) => family.id_family === idFamily)) redirect('/unauthorized')

  // Desde Ayuda se abre un tema concreto para repasarlo
  const initial = GUIDE_STEPS.find((step) => step.id === searchParams.paso)?.id ?? null
  return <GuideWizard key={idFamily} idFamily={idFamily} idUser={user.id} initial={initial} review={initial !== null && searchParams.repaso === '1'} />
}
