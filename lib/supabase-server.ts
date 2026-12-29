import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { pruebaFetch, pruebaSession } from '@/lib/prueba/motor'
import type { Database } from '@/types/supabase'

export function createClient() {
  const cookieStore = cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: pruebaFetch },
      cookies: {
        get(name: string) {
          if (name === 'sb-prueba-auth-token') return pruebaSession()
          return cookieStore.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options })
          } catch (error) {
            // El método set fue llamado desde un Server Component.
            // Esto puede ignorarse si se llama desde un Route Handler.
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: '', ...options })
          } catch (error) {
            // El método remove fue llamado desde un Server Component.
            // Esto puede ignorarse si se llama desde un Route Handler.
          }
        },
      },
    }
  )
}



