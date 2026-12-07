import { NextResponse } from 'next/server'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase-server'
import { isAppAdmin } from '@/lib/admin'

type AuthResult = { user: User; error?: undefined } | { user?: undefined; error: NextResponse }

/** Devuelve el usuario de la sesión o una respuesta 401. */
export async function requireUser(): Promise<AuthResult> {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { error: NextResponse.json({ error: 'No autenticado' }, { status: 401 }) }
  }
  return { user }
}

/** Devuelve el usuario si es el administrador de la app; si no, 401/403. */
export async function requireAppAdmin(): Promise<AuthResult> {
  const result = await requireUser()
  if (result.error) return result
  if (!isAppAdmin(result.user.id, result.user.email || null)) {
    return { error: NextResponse.json({ error: 'Solo el administrador puede hacer esto' }, { status: 403 }) }
  }
  return result
}

/** Devuelve el usuario si pertenece a la familia (o es el administrador); si no, 401/403. */
export async function requireFamilyMember(idFamily: string): Promise<AuthResult> {
  const result = await requireUser()
  if (result.error) return result
  if (isAppAdmin(result.user.id, result.user.email || null)) return result

  const supabase = createClient()
  const { data: membership } = await supabase
    .from('pml_rel_user_family')
    .select('id_family')
    .eq('id_family', idFamily)
    .eq('id_user', result.user.id)
    .maybeSingle()

  if (!membership) {
    return { error: NextResponse.json({ error: 'Sin acceso a la familia' }, { status: 403 }) }
  }
  return result
}
