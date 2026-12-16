import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/push'
import { hashApiToken } from '@/lib/pending-server'
import { loadWidgetSummary } from '@/lib/widget-server'

export const dynamic = 'force-dynamic'

/**
 * Lo llama el widget del iPhone (Scriptable): devuelve cómo va el mes actual frente al presupuesto.
 * Solo lectura. Cabecera `Authorization: Bearer <clave del widget>` (Configuración → Widget del iPhone).
 */
export async function GET(req: NextRequest) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
  if (!token) return NextResponse.json({ error: 'Falta la clave (cabecera Authorization: Bearer ...)' }, { status: 401 })

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ error: 'Servidor sin configurar' }, { status: 500 })

  const { data: owner, error: tokenError } = await admin
    .from('pml_cfg_widget_token')
    .select('id_user, id_family')
    .eq('ds_token_hash', hashApiToken(token))
    .maybeSingle()
  if (tokenError) {
    console.error('Error comprobando la clave del widget:', tokenError.message)
    return NextResponse.json({ error: 'No se pudo comprobar la clave' }, { status: 500 })
  }
  if (!owner) return NextResponse.json({ error: 'Clave no válida' }, { status: 401 })

  // Sigue siendo miembro de la familia (si le quitan el acceso, el widget deja de ver datos)
  const { data: member } = await admin.from('pml_rel_user_family').select('id_user').eq('id_user', owner.id_user).eq('id_family', owner.id_family).maybeSingle()
  if (!member) return NextResponse.json({ error: 'Sin acceso a la familia' }, { status: 403 })

  try {
    const summary = await loadWidgetSummary(admin, owner.id_family, owner.id_user)
    await admin.from('pml_cfg_widget_token').update({ dt_last_used: new Date().toISOString() }).eq('id_user', owner.id_user)
    return NextResponse.json(summary, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('Error calculando el resumen del widget:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'No se pudo calcular el resumen' }, { status: 500 })
  }
}
