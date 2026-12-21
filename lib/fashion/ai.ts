import type { SupabaseClient } from '@supabase/supabase-js'

// Fijo en el código, como en Watches: los parámetros de la petición dependen del modelo.
const FASHION_MODEL = 'gpt-6-luna'

export const isAIConfigured = () => !!process.env.OPENAI_API_KEY

type AskOptions = {
  instructions: string
  input: unknown
  schemaName: string
  schema: Record<string, unknown>
  /** Máximo de búsquedas en internet (0 = sin búsqueda). */
  searches?: number
  timeoutMs: number
}

/** Llama a la API de OpenAI (Responses) y devuelve el JSON de la respuesta, o null si falla. */
export async function askOpenAI<T>({ instructions, input, schemaName, schema, searches = 0, timeoutMs }: AskOptions): Promise<T | null> {
  try {
    const res = await fetch(`${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/responses`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: FASHION_MODEL,
        reasoning: { effort: 'low' },
        store: false,
        instructions,
        input: JSON.stringify(input),
        text: { format: { type: 'json_schema', name: schemaName, strict: true, schema } },
        ...(searches > 0
          ? {
              tools: [{ type: 'web_search', search_context_size: 'low', user_location: { type: 'approximate', country: 'ES' } }],
              max_tool_calls: searches,
            }
          : {}),
      }),
    })
    if (!res.ok) {
      console.error('[ropa] OpenAI', res.status, (await res.text()).slice(0, 300))
      return null
    }
    const payload = await res.json()
    const text = (payload.output ?? [])
      .filter((o: { type?: string }) => o.type === 'message')
      .flatMap((o: { content?: { type?: string; text?: string }[] }) => o.content ?? [])
      .filter((c: { type?: string }) => c.type === 'output_text')
      .map((c: { text?: string }) => c.text ?? '')
      .join('')
    return JSON.parse(text) as T
  } catch (error) {
    console.error('[ropa] OpenAI', error instanceof Error ? error.message : error)
    return null
  }
}

/** Cuenta un uso de la IA. Devuelve false si ya se ha llegado al límite de las últimas 24 horas. */
export async function takeAIUse(client: unknown, userId: string, kind: 'suggest' | 'parse', limit: number) {
  const db = client as SupabaseClient
  const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString()
  const { count, error } = await db
    .from('pml_log_fashion_ai')
    .select('id_log', { count: 'exact', head: true })
    .eq('id_user', userId)
    .eq('ds_kind', kind)
    .gte('dt_created', since)
  if (error) throw error
  if ((count ?? 0) >= limit) return false
  const insert = await db.from('pml_log_fashion_ai').insert({ id_user: userId, ds_kind: kind })
  if (insert.error) throw insert.error
  return true
}
