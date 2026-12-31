import type { Viewport } from 'next'
import { redirect } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import SectionLauncher from '@/components/mybrain/SectionLauncher'
import { createClient } from '@/lib/supabase-server'
import { userHasMyBrainAccess } from '@/lib/mybrain/access'

export const dynamic = 'force-dynamic'

export const viewport: Viewport = { themeColor: '#F4F2EC' }

/** Pantalla de inicio: elegir a qué sección de mybrain ir. */
export default async function MyBrainHomePage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // Quien no tiene acceso a las demás secciones solo usa Finance: va directo.
  if (!(await userHasMyBrainAccess(supabase, user.id))) redirect('/')

  // Tablas de relojes, inversiones, ropa y gastro fuera de los tipos generados: se consultan sin tipar.
  const db = supabase as unknown as SupabaseClient
  const [userData, brands, instruments, fashionBrands, gastroConfig] = await Promise.all([
    supabase.from('pml_dim_user').select('ds_user').eq('id_user', user.id).maybeSingle(),
    db.from('pml_dim_watch_brand').select('id_brand', { count: 'exact', head: true }).eq('id_user', user.id),
    db
      .from('pml_dim_inv_instrument')
      .select('id_instrument', { count: 'exact', head: true })
      .eq('id_user', user.id)
      .eq('is_watchlist', false),
    db.from('pml_dim_fashion_brand').select('id_brand', { count: 'exact', head: true }).eq('id_user', user.id),
    db.from('pml_cfg_gastro').select('id_user', { count: 'exact', head: true }).eq('id_user', user.id),
  ])

  const firstName = userData.data?.ds_user?.split(' ')[0] || user.email?.split('@')[0] || ''
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

  return (
    <SectionLauncher
      firstName={firstName}
      details={{
        finance: 'Gastos, ingresos y presupuestos',
        relojes: brands.error ? null : plural(brands.count ?? 0, 'marca', 'marcas'),
        inversiones: instruments.error ? null : plural(instruments.count ?? 0, 'inversión', 'inversiones'),
        ropa: fashionBrands.error ? null : plural(fashionBrands.count ?? 0, 'marca', 'marcas'),
        // Hasta que se crean sus tablas no se anuncia nada debajo del lema
        gastro: gastroConfig.error ? null : 'Recetas, vinos y restaurantes',
      }}
    />
  )
}
