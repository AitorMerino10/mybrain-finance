import { NextResponse, type NextRequest } from 'next/server'

/** Versión de prueba: sin sesión que comprobar, y ninguna ruta del servidor (/api) se ejecuta. */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname.startsWith('/api')) return NextResponse.json({ error: 'No disponible en la versión de prueba' }, { status: 503 })
  if (/^\/(login|auth|admin|unauthorized|test-connection|mybrain)/.test(pathname)) return NextResponse.redirect(new URL('/', request.url))
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icono|arranque|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
