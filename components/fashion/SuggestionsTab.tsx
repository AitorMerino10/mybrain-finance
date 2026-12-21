'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { SUGGEST_DAILY_LIMIT, cleanUrl } from '@/lib/fashion/constants'
import { setSuggestionStatus } from '@/lib/fashion/mutations'
import type { FashionData, FashionSuggestion } from '@/lib/fashion/types'
import { CategoryTag, DISPLAY, ErrorText, Pill, PinIcon, PriceTag, cardClass, primaryButton, softButton } from './ui'

export function SuggestionsTab({ data, onSave }: { data: FashionData; onSave: (s: FashionSuggestion) => void }) {
  const router = useRouter()
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hidden, setHidden] = useState<string[]>([])
  const suggestions = data.suggestions.filter((s) => !hidden.includes(s.id))

  async function search() {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const res = await fetch('/api/mybrain/ropa/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'No ha podido ser. Prueba otra vez en un rato.')
      setMessage(json.added > 0 ? `${json.added} ${json.added === 1 ? 'marca nueva' : 'marcas nuevas'} para ti.` : 'Esta vez no he encontrado marcas nuevas que encajen. Prueba con otra categoría.')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No ha podido ser. Prueba otra vez en un rato.')
    } finally {
      setBusy(false)
    }
  }

  async function dismiss(s: FashionSuggestion) {
    setHidden((v) => [...v, s.id])
    try {
      await setSuggestionStatus(s.id, 'dismissed')
      router.refresh()
    } catch {
      setHidden((v) => v.filter((id) => id !== s.id))
      setError('No se ha podido descartar')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-[30px] bg-[#F0EBF8] p-6">
        <div>
          <h2 className="text-[32px] font-semibold leading-tight" style={{ fontFamily: DISPLAY }}>
            Descubre marcas nuevas
          </h2>
          <p className="mt-1 text-[16px] text-[#5E5070]">Busco en internet marcas parecidas a las que ya tienes y compruebo que su web existe.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Qué buscar">
          <Pill active={categoryId === null} onClick={() => setCategoryId(null)}>
            De todo
          </Pill>
          {data.categories.map((c) => (
            <Pill key={c.id} color={c.color} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
              {c.name}
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={primaryButton} onClick={search} disabled={busy}>
            {busy ? 'Buscando…' : 'Recomiéndame marcas'}
          </button>
          <span className="text-[14px] text-[#5E5070]">{busy ? 'Puede tardar un minuto.' : `Hasta ${SUGGEST_DAILY_LIMIT} búsquedas al día.`}</span>
        </div>
        <div aria-live="polite">{message && <p className="text-[16px]">{message}</p>}</div>
        <ErrorText>{error}</ErrorText>
      </section>

      {suggestions.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {suggestions.map((s) => (
            <article key={s.id} className={`${cardClass} flex flex-col gap-3 p-5`}>
              <h3 className="break-words text-[28px] font-semibold leading-[1.05]" style={{ fontFamily: DISPLAY }}>
                {s.name}
              </h3>
              {s.reason && <p className="text-[15px] leading-snug text-[#6B5560]">{s.reason}</p>}
              <div className="flex flex-wrap gap-1.5">
                {data.categories
                  .filter((c) => s.categories.includes(c.name))
                  .map((c) => (
                    <CategoryTag key={c.id} category={c} />
                  ))}
                <PriceTag tiers={s.priceTiers} />
              </div>
              {s.city && (
                <p className="inline-flex items-center gap-1.5 text-[14px] text-[#7A636E]">
                  <PinIcon className="h-4 w-4 text-[#C2748A]" />
                  {s.city}
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                <button type="button" className={softButton} onClick={() => onSave(s)}>
                  Guardar
                </button>
                {cleanUrl(s.url) && (
                  <a href={cleanUrl(s.url)!} target="_blank" rel="noopener noreferrer" className={softButton}>
                    Ver la web
                  </a>
                )}
                <button type="button" onClick={() => dismiss(s)} className="h-11 px-2 text-[14px] text-[#7A636E] underline underline-offset-4">
                  No me gusta
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
