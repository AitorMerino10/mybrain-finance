/** Precios de cierre de Yahoo Finance (acciones, ETFs, fondos y divisas). Solo servidor. */
export type PriceSeries = { currency: string; closes: Array<{ date: string; close: number }> }

const HOSTS = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com']

async function getJson(path: string): Promise<any> {
  let last: unknown
  for (const host of HOSTS) {
    try {
      const res = await fetch(host + path, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
      if (res.ok) return await res.json()
      last = new Error(`Yahoo respondió ${res.status}`)
    } catch (error) {
      last = error
    }
  }
  throw last
}

/** Pasa la respuesta de Yahoo a cierres por día (fecha de la bolsa donde cotiza). Descarta la sesión de hoy si aún no ha cerrado. */
export function parseChart(json: any, now: Date): PriceSeries {
  const result = json?.chart?.result?.[0]
  if (!result?.meta?.currency) throw new Error('Yahoo no tiene precios')
  const { meta } = result
  const day = (seconds: number) => new Date((seconds + (meta.gmtoffset ?? 0)) * 1000).toISOString().slice(0, 10)
  const session = meta.currentTradingPeriod?.regular
  const isPair = meta.instrumentType === 'CURRENCY'
  const openDay = !isPair && session?.end && now.getTime() / 1000 < session.end ? day(session.start) : null
  // La bolsa de Londres cotiza en peniques
  const pence = meta.currency === 'GBp'
  const quotes: Array<number | null> = result.indicators?.quote?.[0]?.close ?? []
  const byDate = new Map<string, number>()
  ;((result.timestamp ?? []) as number[]).forEach((t, i) => {
    const close = quotes[i]
    if (close != null && close > 0 && day(t) !== openDay) byDate.set(day(t), pence ? close / 100 : close)
  })
  return {
    currency: pence ? 'GBP' : meta.currency,
    closes: Array.from(byDate, ([date, close]) => ({ date, close })).sort((a, b) => a.date.localeCompare(b.date)),
  }
}

export async function fetchPrices(symbol: string, now = new Date()): Promise<PriceSeries> {
  return parseChart(await getJson(`/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1d`), now)
}

/** Busca el código de Yahoo de un ISIN. Devuelve null si no lo encuentra. */
export async function findSymbol(isin: string): Promise<string | null> {
  const json = await getJson(`/v1/finance/search?q=${encodeURIComponent(isin)}&quotesCount=1&newsCount=0`)
  return json?.quotes?.[0]?.symbol ?? null
}
