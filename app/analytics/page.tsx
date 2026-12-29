import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Navigation from '@/components/Navigation'
import GuideBar from '@/components/onboarding/GuideBar'
import AnalyticsPageClient from '@/components/AnalyticsPageClient'
import { getFamilyMembers, getUserFamilies } from '@/lib/family'
import { getAllCategoriesByFamily } from '@/lib/categories'
import { getTagsByFamily } from '@/lib/tags'
import { isMyBrainFamilyAllowed } from '@/lib/mybrain/access'

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: { family?: string; tab?: string }
}) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Obtener información del usuario
  const { data: userData } = await supabase
    .from('pml_dim_user')
    .select('ds_user, ds_email')
    .eq('id_user', user.id)
    .single()

  // Obtener todas las familias del usuario
  const families = await getUserFamilies(supabase, user.id)
  
  // Determinar qué familia usar (de searchParams o la primera)
  const selectedFamilyId = searchParams.family || families[0]?.id_family

  if (!selectedFamilyId || !families.find(f => f.id_family === selectedFamilyId)) {
    redirect('/unauthorized')
  }

  // Cargar datos iniciales
  const [familyMembers, categories, tags] = await Promise.all([
    getFamilyMembers(supabase, selectedFamilyId),
    getAllCategoriesByFamily(supabase, selectedFamilyId),
    getTagsByFamily(supabase, selectedFamilyId),
  ])

  return (
    <div className="min-h-screen bg-slate-50">
      <Navigation
        idFamily={selectedFamilyId}
        idUser={user.id}
        userData={userData}
        families={families.map(f => ({ id_family: f.id_family, ds_family: f.ds_family }))}
        currentFamilyId={selectedFamilyId}
        showMyBrainLink={isMyBrainFamilyAllowed(selectedFamilyId)}
      />
      
      {/* Main Content */}
      <main className="app-main">
        <div className="pt-4 sm:pt-6 pb-6 lg:pb-8 lg:pt-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <GuideBar key={selectedFamilyId} idFamily={selectedFamilyId} idUser={user.id} />
          </div>
          <AnalyticsPageClient
            key={selectedFamilyId}
            idFamily={selectedFamilyId}
            idUser={user.id}
            familyMembers={familyMembers}
            categories={categories}
            tags={tags}
            initialSection={searchParams.tab === 'budgets' ? 'budgets' : undefined}
          />
        </div>
      </main>
    </div>
  )
}

