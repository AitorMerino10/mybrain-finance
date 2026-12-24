import { NextResponse } from 'next/server'
import { HIDDEN_COOKIE } from '@/lib/investments/hidden-cookie'

/** Recuerda si el modo oculto está puesto en este navegador. La pone el servidor porque Safari borra a los 7 días las que pone la página. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (typeof body?.hidden !== 'boolean') return NextResponse.json({ error: 'Falta hidden' }, { status: 400 })
  const response = NextResponse.json({ ok: true })
  response.cookies.set(HIDDEN_COOKIE, body.hidden ? '1' : '0', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 365,
  })
  return response
}
