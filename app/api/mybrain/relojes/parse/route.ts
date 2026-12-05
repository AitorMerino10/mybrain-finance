import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { enforceMyBrainAIRateLimit } from '@/lib/mybrain/ai-guardrails'
import { userHasMyBrainAccess } from '@/lib/mybrain/access'
import { COUNTRY_BY_CODE, CURRENCIES, MOVEMENTS } from '@/lib/watches/constants'
import type { WatchCaptureProposal } from '@/lib/watches/types'


const SYSTEM_PROMPT = [
  'You turn a short note about a wristwatch into JSON for a personal watch catalogue.',
  'Return ONLY a JSON object with keys: brand, model, price, currency, countryCode, brandType, movement, frequencyHz, note.',
  'brand: the watch brand name with its usual capitalisation (e.g. "Kiwame Tokyo", "Favre-Leuba"). If the text is only a brand, model is null.',
  'model: the model name only, without the brand, or null.',
  'price: number stated by the user, or null. Never invent a price.',
  `currency: one of ${CURRENCIES.join(', ')}; "dólares"/"$" = USD, "libras" = GBP, default EUR.`,
  'countryCode: ISO 3166-1 alpha-2 of the brand origin if you are confident (well-known brands), else null.',
  'brandType: "classic" for established/heritage brands, "microbrand" for small independent young brands; null if unsure.',
  `movement: one of ${MOVEMENTS.map((m) => m.value).join(', ')} only if stated or certain for that exact model, else null.`,
  'frequencyHz: only if stated (e.g. 28800 vph = 4), else null.',
  'note: any opinion or detail the user wrote (in their language), else null.',
  'If the brand matches one of knownBrands (case-insensitive or obvious typo), use that exact spelling.',
].join('\n')

export async function POST(request: Request) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await userHasMyBrainAccess(supabase, user.id))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const rateLimit = enforceMyBrainAIRateLimit('watch-parse', user.id, 20, 5 * 60_000)
  if (!rateLimit.ok) {
    return NextResponse.json({ error: 'Demasiadas peticiones seguidas. Prueba en unos segundos.' }, { status: 429 })
  }

  const body = await request.json().catch(() => null)
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 500) : ''
  if (!text) return NextResponse.json({ error: 'Escribe algo' }, { status: 400 })

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'IA no configurada' }, { status: 503 })

  const { data: brands } = await supabase.from('pml_dim_watch_brand').select('ds_name').eq('id_user', user.id)

  const response = await fetch(`${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify({ text, knownBrands: (brands ?? []).map((b) => b.ds_name) }) },
      ],
    }),
  })
  if (!response.ok) return NextResponse.json({ error: 'La IA no ha respondido' }, { status: 502 })

  const payload = await response.json().catch(() => null)
  let raw: Record<string, unknown> = {}
  try {
    raw = JSON.parse(payload?.choices?.[0]?.message?.content ?? '{}')
  } catch {
    return NextResponse.json({ error: 'Respuesta de IA no válida' }, { status: 502 })
  }

  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
  const currency = str(raw.currency)?.toUpperCase()
  const country = str(raw.countryCode)?.toUpperCase() ?? null
  const movement = str(raw.movement)

  const proposal: WatchCaptureProposal = {
    brand: str(raw.brand),
    model: str(raw.model),
    price: numOrNull(raw.price),
    currency: currency && (CURRENCIES as readonly string[]).includes(currency) ? currency : 'EUR',
    countryCode: country && COUNTRY_BY_CODE.has(country) ? country : null,
    brandType: raw.brandType === 'classic' || raw.brandType === 'microbrand' ? raw.brandType : null,
    movement: movement && MOVEMENTS.some((m) => m.value === movement) ? movement : null,
    frequencyHz: numOrNull(raw.frequencyHz),
    note: str(raw.note),
  }
  return NextResponse.json({ proposal })
}
