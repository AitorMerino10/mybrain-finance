import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Navigation from '@/components/Navigation'
import GuideBar from '@/components/onboarding/GuideBar'
import CategoryManager from '@/components/CategoryManager'
import NotificationsSettings from '@/components/NotificationsSettings'
import RecurringSettings from '@/components/RecurringSettings'
import MobilePaymentsSettings from '@/components/MobilePaymentsSettings'
import WidgetSettings from '@/components/WidgetSettings'
import SettingsMenu, { type SettingsSection } from '@/components/SettingsMenu'
import HelpTooltip from '@/components/HelpTooltip'
import { getUserFamilies } from '@/lib/family'
import Link from 'next/link'
import { isMyBrainFamilyAllowed } from '@/lib/mybrain/access'
import { isAppAdmin } from '@/lib/admin'

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { family?: string; section?: string }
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

  const section: SettingsSection =
    searchParams.section === 'notificaciones'
      ? 'notificaciones'
      : searchParams.section === 'pagos'
        ? 'pagos'
        : searchParams.section === 'widget'
          ? 'widget'
          : searchParams.section === 'recurrentes'
            ? 'recurrentes'
            : 'verticales'
  const showAdmin = isAppAdmin(user.id, userData?.ds_email || null)

  return (
    <div className="min-h-screen bg-gray-50">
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
        <div className="pt-4 sm:pt-6 pb-6 lg:pb-8 lg:pt-12 bg-gray-50 min-h-screen">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-4 sm:mb-6 flex items-center gap-3">
              {/* Botón volver en móvil */}
              <Link
                href="/"
                className="lg:hidden text-gray-600 hover:text-gray-900 transition-colors touch-manipulation p-2 -ml-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </Link>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold italic text-gray-900 mb-1.5">Configuración</h1>
                <HelpTooltip content="Crea todo lo que necesites y ordénalo a tu gusto para encontrarlas antes." />
              </div>
            </div>

            <GuideBar key={selectedFamilyId} idFamily={selectedFamilyId} idUser={user.id} />
            <SettingsMenu idFamily={selectedFamilyId} active={section} showAdmin={showAdmin} />

            <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm border border-gray-100">
              {section === 'notificaciones' ? (
                <NotificationsSettings />
              ) : section === 'recurrentes' ? (
                <RecurringSettings idFamily={selectedFamilyId} idUser={user.id} />
              ) : section === 'pagos' ? (
                <MobilePaymentsSettings idFamily={selectedFamilyId} />
              ) : section === 'widget' ? (
                <WidgetSettings idFamily={selectedFamilyId} />
              ) : (
                <CategoryManager idFamily={selectedFamilyId} />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

