import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { enforceMyBrainAIRateLimit } from '@/lib/mybrain/ai-guardrails'
import { userHasMyBrainAccess } from '@/lib/mybrain/access'
import {
  COUNTRY_BY_CODE,
  CURRENCIES,
  DEFAULT_COMPLICATIONS,
  DEFAULT_STYLES,
  MOVEMENTS,
  priceInEur,
  WATCH_PHOTO_BUCKET,
} from '@/lib/watches/constants'
import type { WatchCaptureProposal } from '@/lib/watches/types'

export const maxDuration = 30

// Fijo en el código (no en OPENAI_MODEL): los parámetros de la petición dependen del modelo.
// Con razonamiento activo, los gpt-6 rechazan `temperature`.
const WATCH_PARSE_MODEL = 'gpt-6-luna'

const SYSTEM_PROMPT = [
  'You fill in a personal wristwatch catalogue. The input is a short note written by the user (Spanish), and sometimes the text of a web page about a watch.',
  'Return ONLY a JSON object with these keys:',
  'brand, model, reference, price, currency, countryCode, brandType, brandMinPrice, movement, frequencyHz, year, diameterMm, complications, styles, note, brandNote, brandUrl, modelUrl, imageUrl.',
  'Fill EVERY field you can. Use the web page first, then the note, then your own knowledge of the exact model/brand when you are confident. Use null when you really do not know.',
  'brand: usual capitalisation (e.g. "Kiwame Tokyo", "Favre-Leuba"). If it matches one of knownBrands (case-insensitive or obvious typo), use that exact spelling.',
  'model: model name only, without the brand, in normal case (not ALL CAPS). null if the input is only about a brand.',
  'reference: official reference number if known.',
  'price: number. The price stated by the user or the page; otherwise the current official retail price if you know it well. Never guess wildly.',
  `currency: one of ${CURRENCIES.join(', ')}; "dólares"/"$" = USD, "libras"/"£" = GBP, default EUR.`,
  'countryCode: ISO 3166-1 alpha-2 of the brand origin.',
  'brandType: "classic" for established/heritage brands, "microbrand" for small independent young brands.',
  'brandMinPrice: entry price of the BRAND in euros (its cheapest current watch), number, if you know it.',
  `movement: one of ${MOVEMENTS.map((m) => m.value).join(', ')}.`,
  'frequencyHz: beat rate for mechanical movements (28800 vph = 4, 21600 vph = 3), else null.',
  'year: launch year of the model. diameterMm: case diameter in mm (number).',
  `complications: array, pick from ${DEFAULT_COMPLICATIONS.join(', ')} (or other short Spanish names).`,
  `styles: array, pick from ${DEFAULT_STYLES.join(', ')}.`,
  'note: one short sentence in Spanish on what makes the MODEL special, plus any opinion the user wrote. brandNote: one short sentence in Spanish on the brand (city, founding year, what it is known for).',
  'brandUrl: official brand website. modelUrl: the page URL given by the user if any, else the official model page if you know it.',
  'imageUrl: the main product image URL from the page (og:image) if given, else null.',
].join('\n')

function isPublicHttpUrl(raw: string) {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    const host = url.hostname.toLowerCase()
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^(\d+\.){3}\d+$/.test(host) ||
      host.includes(':')
    )
      return null
    return url
  } catch {
    return null
  }
}

async function fetchWithTimeout(url: string, ms: number) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mybrain-watches/1.0)', Accept: 'text/html,image/*;q=0.9,*/*;q=0.8' },
    })
  } finally {
    clearTimeout(timer)
  }
}

/** Descarga la página y deja título, metadatos y texto plano (recortado). */
async function readPage(url: URL) {
  const res = await fetchWithTimeout(url.toString(), 8000)
  if (!res.ok) return null
  const html = (await res.text()).slice(0, 600_000)
  const meta = (name: string) =>
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']+)["']`, 'i'))?.[1] ??
    html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${name}["']`, 'i'))?.[1] ??
    null
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? null
  const jsonLd = Array.from(html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi))
    .map((m) => m[1].trim())
    .join('\n')
    .slice(0, 6000)
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12000)
  let image = meta('og:image') ?? meta('twitter:image')
  if (image) {
    try {
      image = new URL(image, url).toString()
    } catch {
      image = null
    }
  }
  return { url: url.toString(), title, description: meta('og:description') ?? meta('description'), image, jsonLd, text }
}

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
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1000) : ''
  if (!text) return NextResponse.json({ error: 'Escribe algo' }, { status: 400 })

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'IA no configurada' }, { status: 503 })

  // Si hay un enlace, leemos la página para sacar los datos de ahí.
  const link = text.match(/https?:\/\/[^\s]+/i)?.[0]
  const linkUrl = link ? isPublicHttpUrl(link) : null
  const page = linkUrl ? await readPage(linkUrl).catch(() => null) : null

  const { data: brands } = await supabase.from('pml_dim_watch_brand').select('ds_name').eq('id_user', user.id)

  const response = await fetch(`${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: WATCH_PARSE_MODEL,
      reasoning_effort: 'low',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify({ note: text, page, knownBrands: (brands ?? []).map((b) => b.ds_name) }) },
      ],
    }),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    console.error('[watch-parse] OpenAI', response.status, detail.slice(0, 500))
    return NextResponse.json({ error: 'La IA no ha respondido' }, { status: 502 })
  }

  const payload = await response.json().catch(() => null)
  let raw: Record<string, unknown> = {}
  try {
    raw = JSON.parse(payload?.choices?.[0]?.message?.content ?? '{}')
  } catch {
    return NextResponse.json({ error: 'Respuesta de IA no válida' }, { status: 502 })
  }

  const str = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
  const numOrNull = (v: unknown) => {
    const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v
    return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null
  }
  const list = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim().slice(0, 40)).slice(0, 6) : []
  const urlOrNull = (v: unknown) => {
    const s = str(v, 500)
    return s && /^https?:\/\//i.test(s) ? s : null
  }
  const currency = str(raw.currency)?.toUpperCase()
  const country = str(raw.countryCode)?.toUpperCase() ?? null
  const movement = str(raw.movement)
  const year = numOrNull(raw.year)

  // Foto del enlace: la guardamos ya en tu carpeta privada de fotos.
  let photoPath: string | null = null
  let photoUrl: string | null = null
  const imageCandidate = page?.image ?? (linkUrl ? urlOrNull(raw.imageUrl) : null)
  const imageUrl = imageCandidate ? isPublicHttpUrl(imageCandidate) : null
  if (imageUrl) {
    try {
      const img = await fetchWithTimeout(imageUrl.toString(), 8000)
      const type = img.headers.get('content-type') ?? ''
      if (img.ok && type.startsWith('image/')) {
        const bytes = await img.arrayBuffer()
        if (bytes.byteLength > 0 && bytes.byteLength < 8 * 1024 * 1024) {
          const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'
          const path = `${user.id}/${crypto.randomUUID()}.${ext}`
          const { error } = await supabase.storage.from(WATCH_PHOTO_BUCKET).upload(path, bytes, { contentType: type, upsert: false })
          if (!error) {
            photoPath = path
            const { data } = await supabase.storage.from(WATCH_PHOTO_BUCKET).createSignedUrl(path, 60 * 60)
            photoUrl = data?.signedUrl ?? null
          }
        }
      }
    } catch {
      // Sin foto: se puede subir a mano.
    }
  }

  const proposal: WatchCaptureProposal = {
    brand: str(raw.brand, 80),
    model: str(raw.model, 120),
    reference: str(raw.reference, 60),
    // Todo en euros: si el precio venía en otra moneda, se convierte (cambio aproximado).
    price: priceInEur(numOrNull(raw.price), currency && (CURRENCIES as readonly string[]).includes(currency) ? currency : 'EUR'),
    currency: 'EUR',
    countryCode: country && COUNTRY_BY_CODE.has(country) ? country : null,
    brandType: raw.brandType === 'classic' || raw.brandType === 'microbrand' ? raw.brandType : null,
    brandMinPrice: numOrNull(raw.brandMinPrice),
    movement: movement && MOVEMENTS.some((m) => m.value === movement) ? movement : null,
    frequencyHz: numOrNull(raw.frequencyHz),
    year: year != null && year > 1700 && year < 2100 ? Math.round(year) : null,
    diameterMm: numOrNull(raw.diameterMm),
    complications: list(raw.complications),
    styles: list(raw.styles),
    note: str(raw.note, 400),
    brandNote: str(raw.brandNote, 300),
    brandUrl: urlOrNull(raw.brandUrl),
    modelUrl: linkUrl?.toString() ?? urlOrNull(raw.modelUrl),
    photoPath,
    photoUrl,
  }
  return NextResponse.json({ proposal })
}
