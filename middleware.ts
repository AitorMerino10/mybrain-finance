import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/supabase'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        // Todas las cookies a la vez. Una sesión larga va partida en dos (.0 y .1): si se crea una respuesta
        // por cada cookie, solo llega la última al navegador, la sesión queda rota y vuelve a pedir el login.
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  // Una redirección es otra respuesta: hay que pasarle las cookies de la sesión recién renovada
  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone()
    url.pathname = path
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return redirect
  }

  const pathname = request.nextUrl.pathname
  
  // Logging para debugging
  console.log('🔵 Middleware ejecutado para:', pathname)
  const cookieNames = request.cookies.getAll().map(c => c.name)
  console.log('🔵 Cookies disponibles:', cookieNames)

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  console.log('🔵 Usuario encontrado:', !!user)
  console.log('🔵 Error al obtener usuario:', userError?.message)

  // Excluir el callback de autenticación - debe procesarse sin interferencia
  if (pathname.startsWith('/auth/callback')) {
    return response
  }

  // Proteger la ruta /dashboard
  if (pathname.startsWith('/dashboard')) {
    if (!user) {
      console.log('❌ Usuario no autenticado, redirigiendo a login')
      return redirectTo('/login')
    }

    console.log('✅ Usuario autenticado:', user.id)

    // Verificar si el usuario tiene una familia asociada
    const { data: userFamily, error } = await supabase
      .from('pml_rel_user_family')
      .select('id_family')
      .eq('id_user', user.id)
      .limit(1)
      .maybeSingle()

    console.log('🔵 Familia encontrada:', !!userFamily)
    console.log('🔵 Error al buscar familia:', error?.message)

    // Si hay error (que no sea "no encontrado") o no hay familia, redirigir
    if ((error && error.code !== 'PGRST116') || !userFamily) {
      console.log('⚠️ Usuario sin familia, redirigiendo a unauthorized')
      return redirectTo('/unauthorized')
    }
  }

  // Si el usuario está autenticado y va a /login, redirigir a dashboard
  if (pathname === '/login' && user) {
    return redirectTo('/dashboard')
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|icono|arranque|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

