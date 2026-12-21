import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/push'
import { updateDailyValuations } from '@/lib/investments/daily'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Guarda el valor diario de las inversiones. Lo lanza Vercel (ver vercel.json, hora de Madrid):
 * - de lunes a viernes a las 22:40, con las bolsas ya cerradas
 * - de lunes a sábado a las 9:40, para los fondos, que publican su precio uno o dos días después
 * Se puede repetir sin problema: rellena los días que falten y no toca lo guardado a mano.
 * `?dry=1` calcula sin guardar nada. La respuesta solo lleva recuentos, nunca importes.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ error: 'Servidor sin configurar' }, { status: 500 })

  try {
    const result = await updateDailyValuations(admin, { dryRun: req.nextUrl.searchParams.get('dry') === '1' })
    if (result.warnings.length) console.warn('Precios de inversiones con avisos', result.warnings)
    return NextResponse.json(result, { status: result.ok ? 200 : 502 })
  } catch (error) {
    console.error('Error actualizando el valor de las inversiones', error)
    return NextResponse.json({ error: 'No se ha podido actualizar' }, { status: 500 })
  }
}
