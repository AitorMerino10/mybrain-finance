import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { hashApiToken } from '@/lib/pending-server'
import { generateWidgetToken } from '@/lib/widget-server'

// Clave del widget de inversiones: independiente de la del widget de gastos (/api/widget/token).
const TABLE = 'pml_cfg_inv_widget_token'

async function currentUser() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  // La tabla aún no está en los tipos generados de Supabase
  return { db: supabase as unknown as { from: (table: string) => any }, user }
}

/** Estado de la clave (nunca devuelve la clave, solo si existe y cuándo se usó). */
export async function GET() {
  const { db, user } = await currentUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  const { data, error } = await db.from(TABLE).select('dt_created, dt_last_used').eq('id_user', user.id).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ token: data ? { createdAt: data.dt_created, lastUsedAt: data.dt_last_used } : null })
}

/** Crea (o regenera) la clave. Se devuelve una sola vez: en la base de datos solo queda su hash. */
export async function POST() {
  const { db, user } = await currentUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  const token = generateWidgetToken()
  const { error } = await db
    .from(TABLE)
    .upsert({ id_user: user.id, ds_token_hash: hashApiToken(token), dt_created: new Date().toISOString(), dt_last_used: null })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ token })
}

export async function DELETE() {
  const { db, user } = await currentUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  const { error } = await db.from(TABLE).delete().eq('id_user', user.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
