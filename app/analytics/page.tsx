import Link from 'next/link'
import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Navigation from '@/components/Navigation'
import AnalyticsPageClient from '@/components/AnalyticsPageClient'
import { getFamilyMembers, getUserFamilies } from '@/lib/family'
import { getAllCategoriesByFamily } from '@/lib/categories'
import { getTagsByFamily } from '@/lib/tags'
import { isMyBrainFamilyAllowed } from '@/lib/mybrain/access'

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: { guia?: string; family?: string; tab?: string }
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
        {searchParams.guia && (
          <Link
            href={`/guia?family=${selectedFamilyId}`}
            className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-40 mx-auto flex min-h-[52px] max-w-sm items-center justify-center rounded-2xl bg-slate-900 px-5 font-semibold text-white shadow-2xl lg:bottom-6"
          >
            Volver a la guía →
          </Link>
        )}
      </main>
    </div>
  )
}

