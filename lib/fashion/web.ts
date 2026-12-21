import { lookup } from 'dns/promises'
import { isIP } from 'net'
import { nameKey } from './constants'

// Lectura de webs desde el servidor: solo direcciones públicas, también tras cada redirección.

function isPrivateIp(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase()
    if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7))
    return !/^[23]/.test(v) // fuera del rango global 2000::/3
  }
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19))
  )
}

async function isPublicUrl(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false
  if (url.port || url.username || !url.hostname.includes('.') || isIP(url.hostname)) return false
  try {
    const found = await lookup(url.hostname, { all: true })
    return found.length > 0 && found.every((f) => !isPrivateIp(f.address))
  } catch {
    return false
  }
}

async function readLimited(res: Response, maxBytes: number) {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  while (size < maxBytes) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    text += decoder.decode(value, { stream: true })
  }
  await reader.cancel().catch(() => undefined)
  return text
}

export type WebPage = { url: string; status: number; html: string }

/** Descarga una página pública. null si no existe, no responde o no es pública. */
export async function fetchPage(rawUrl: string, timeoutMs = 8000): Promise<WebPage | null> {
  const signal = AbortSignal.timeout(timeoutMs)
  try {
    let url = new URL(rawUrl)
    for (let hop = 0; hop < 5; hop++) {
      if (!(await isPublicUrl(url))) return null
      const res = await fetch(url, {
        signal,
        redirect: 'manual',
        cache: 'no-store',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; mybrain/1.0)', Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'es-ES,es;q=0.9' },
      })
      const next = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && next) {
        await res.body?.cancel()
        url = new URL(next, url)
        continue
      }
      const isHtml = (res.headers.get('content-type') ?? '').includes('html')
      return { url: url.toString(), status: res.status, html: isHtml ? await readLimited(res, 800_000) : '' }
    }
  } catch {
    // Sin respuesta, dominio inexistente o demasiado lenta
  }
  return null
}

export function pageText(html: string, max: number) {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&euro;/g, '€')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

export function pageTitle(html: string) {
  return html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim().slice(0, 200) ?? null
}

/** Busca en la portada el enlace a "Tiendas" de la misma web. */
export function findStoresLink(page: WebPage) {
  const base = new URL(page.url)
  for (const m of Array.from(page.html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi))) {
    const label = m[2].replace(/<[^>]+>/g, ' ')
    if (!/tiendas|d[oó]nde estamos|stores|showroom|store-locator/i.test(`${m[1]} ${label}`)) continue
    try {
      const url = new URL(m[1].replace(/&amp;/g, '&'), base)
      if (url.hostname === base.hostname && url.pathname !== base.pathname) return url.toString()
    } catch {
      // Enlace mal formado
    }
  }
  return null
}

/** ¿Existe la web y es de esta marca? Comprueba que responde y que la marca aparece en el dominio o en la página. */
export async function verifyBrandSite(name: string, rawUrl: string): Promise<string | null> {
  const page = await fetchPage(rawUrl)
  if (!page) return null
  const key = nameKey(name)
  if (key.length < 2) return null
  const inHost = nameKey(new URL(page.url).hostname).includes(key)
  // Algunas tiendas bloquean a los robots: vale si el dominio lleva el nombre de la marca.
  if ([401, 403, 429].includes(page.status)) return inHost ? page.url : null
  if (page.status >= 400) return null
  return inHost || nameKey(`${pageTitle(page.html) ?? ''} ${pageText(page.html, 60_000)}`).includes(key) ? page.url : null
}
