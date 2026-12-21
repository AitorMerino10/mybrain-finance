import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/push'
import { hashApiToken } from '@/lib/pending-server'
import { loadInvestmentsWidgetSummary } from '@/lib/investments/widget'

export const dynamic = 'force-dynamic'

/**
 * Lo llama el widget de inversiones del iPhone (Scriptable): cómo va la cartera este año, este mes y esta semana.
 * Solo lectura y SOLO porcentajes (nunca euros). Clave propia, distinta de la del widget de gastos:
 * cabecera `Authorization: Bearer <clave>` (Inversiones → Configuración → Widget del iPhone).
 * Las inversiones son de cada persona (no de la familia): se devuelven las del dueño de la clave.
 */
export async function GET(req: NextRequest) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
  if (!token) return NextResponse.json({ error: 'Falta la clave (cabecera Authorization: Bearer ...)' }, { status: 401 })

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ error: 'Servidor sin configurar' }, { status: 500 })

  // La tabla aún no está en los tipos generados de Supabase
  const db = admin as unknown as { from: (table: string) => any }
  const { data: owner, error: tokenError } = await db.from('pml_cfg_inv_widget_token').select('id_user').eq('ds_token_hash', hashApiToken(token)).maybeSingle()
  if (tokenError) {
    console.error('Error comprobando la clave del widget:', tokenError.message)
    return NextResponse.json({ error: 'No se pudo comprobar la clave' }, { status: 500 })
  }
  if (!owner) return NextResponse.json({ error: 'Clave no válida' }, { status: 401 })

  try {
    const summary = await loadInvestmentsWidgetSummary(admin, owner.id_user)
    await db.from('pml_cfg_inv_widget_token').update({ dt_last_used: new Date().toISOString() }).eq('id_user', owner.id_user)
    return NextResponse.json(summary, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('Error calculando el widget de inversiones:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'No se pudo calcular el resumen' }, { status: 500 })
  }
}
