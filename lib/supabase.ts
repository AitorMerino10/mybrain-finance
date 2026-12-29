import { createBrowserClient } from '@supabase/ssr'
import { processLock } from '@supabase/supabase-js'
import { installPrueba, pruebaFetch } from '@/lib/prueba/motor'
import type { Database } from '@/types/supabase'

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Variables de entorno de Supabase no configuradas. Asegúrate de que NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY estén definidas en tu archivo .env.local. Reinicia el servidor de desarrollo después de crear o modificar el archivo .env.local'
    )
  }

  // processLock en vez del bloqueo entre pestañas del navegador: en Safari de iPhone ese
  // bloqueo puede quedarse colgado al volver a la app y dejar cualquier guardado en "Guardando…".
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey, { auth: { lock: processLock }, global: { fetch: pruebaFetch } })
}

installPrueba()

// Crear el cliente de forma lazy
let supabaseInstance: ReturnType<typeof createClient> | null = null

export const supabase = (() => {
  if (!supabaseInstance) {
    supabaseInstance = createClient()
  }
  return supabaseInstance
})()

