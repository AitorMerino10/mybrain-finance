'use client'

import { useState } from 'react'
import { SUGGEST_DAILY_LIMIT, cleanUrl } from '@/lib/fashion/constants'
import { saveSuggestion, setSuggestionStatus } from '@/lib/fashion/mutations'
import type { FashionData, FashionSuggestion } from '@/lib/fashion/types'
import { withTimeout } from '@/lib/watches/mutations'
import { CategoryTag, ErrorText, Pill, PinIcon, PriceTag, cardClass, primaryButton, softButton } from './ui'
import { useReload } from './useFashionData'

/** Con `owner` se busca a partir de la ropa de otra persona: la lista (`found`) dura lo que la visita, y lo que se guarda va a las marcas propias. */
export function SuggestionsTab({
  data,
  owner,
  found,
  onFound,
  onEdit,
}: {
  data: FashionData
  owner?: { id: string; name: string }
  found: FashionSuggestion[]
  onFound: (s: FashionSuggestion[]) => void
  onEdit: (brandId: string) => void
}) {
  const reload = useReload()
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hidden, setHidden] = useState<string[]>([])
  // Las guardadas se quedan en su sitio con el aviso, aunque ya no vengan en los datos
  const [saved, setSaved] = useState<{ suggestion: FashionSuggestion; index: number; brandId: string }[]>([])
  const [saving, setSaving] = useState<string | null>(null)
  const suggestions = (owner ? found : data.suggestions).filter((s) => !hidden.includes(s.id) && !saved.some((x) => x.suggestion.id === s.id))
  ;[...saved].sort((a, b) => a.index - b.index).forEach((x) => suggestions.splice(x.index, 0, x.suggestion))

  async function search() {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const res = await fetch('/api/mybrain/ropa/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId, ownerId: owner?.id }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'No ha podido ser. Prueba otra vez en un rato.')
      setMessage(json.added > 0 ? `${json.added} ${json.added === 1 ? 'marca nueva' : 'marcas nuevas'} con el mismo estilo.` : 'Esta vez no he encontrado marcas nuevas que encajen. Prueba con otra categoría.')
      if (owner) {
        setHidden([])
        setSaved([])
        onFound(json.suggestions ?? [])
      } else reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No ha podido ser. Prueba otra vez en un rato.')
    } finally {
      setBusy(false)
    }
  }

  async function save(s: FashionSuggestion, index: number) {
    setSaving(s.id)
    setError(null)
    try {
      const brandId = await withTimeout(saveSuggestion(s))
      setSaved((v) => [...v, { suggestion: s, index, brandId }])
      if (!owner) await setSuggestionStatus(s.id, 'saved')
      reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar')
    } finally {
      setSaving(null)
    }
  }

  async function dismiss(s: FashionSuggestion) {
    setHidden((v) => [...v, s.id])
    if (owner) return
    try {
      await setSuggestionStatus(s.id, 'dismissed')
      reload()
    } catch {
      setHidden((v) => v.filter((id) => id !== s.id))
      setError('No se ha podido descartar')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-xl bg-[#FBF1E4] p-6">
        <div>
          <h2 className="text-[24px] font-semibold tracking-[-0.01em] leading-tight">
            Marcas parecidas a {owner ? `las de ${owner.name}` : 'las tuyas'}
          </h2>
          <p className="mt-1 text-[16px] text-[#5F5042]">{`La IA mira ${owner ? 'sus' : 'tus'} ${data.brands.length} marcas, busca en internet otras del mismo estilo y precio, y comprueba que su web existe.`}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Qué buscar">
          <Pill active={categoryId === null} onClick={() => setCategoryId(null)}>
            De todo
          </Pill>
          {data.categories.map((c) => (
            <Pill key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
              {c.name}
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={primaryButton} onClick={search} disabled={busy}>
            {busy ? 'Buscando…' : 'Buscar marcas parecidas'}
          </button>
          <span className="text-[14px] text-[#5F5042]">{busy ? 'Puede tardar un minuto.' : `Hasta ${SUGGEST_DAILY_LIMIT} búsquedas al día.`}</span>
        </div>
        <div aria-live="polite">{message && <p className="text-[16px]">{message}</p>}</div>
        <ErrorText>{error}</ErrorText>
      </section>

      {suggestions.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {suggestions.map((s, index) => {
            const brandId = saved.find((x) => x.suggestion.id === s.id)?.brandId
            return (
            <article key={s.id} className={`${cardClass} flex flex-col gap-3 p-5`}>
              <h3 className="break-words text-[20px] font-semibold leading-tight">
                {s.name}
              </h3>
              {s.reason && <p className="text-[15px] leading-snug text-[#5F5042]">{s.reason}</p>}
              <div className="flex flex-wrap gap-1.5">
                {data.categories
                  .filter((c) => s.categories.includes(c.name))
                  .map((c) => (
                    <CategoryTag key={c.id} category={c} />
                  ))}
                <PriceTag tiers={s.priceTiers} />
              </div>
              {s.city && (
                <p className="inline-flex items-center gap-1.5 text-[14px] text-[#6F5F50]">
                  <PinIcon className="h-4 w-4 text-[#CF6D2B]" />
                  {s.city}
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                {brandId ? (
                  <p role="status" className="mr-1 inline-flex h-11 items-center text-[15px] font-medium text-[#4A5A1E]">
                    Guardada en {owner ? 'tus marcas' : 'Marcas'}
                  </p>
                ) : (
                  <button type="button" className={`${primaryButton} !h-11 !px-4 !text-[15px]`} onClick={() => save(s, index)} disabled={saving !== null}>
                    {saving === s.id ? 'Guardando…' : owner ? 'Guardar en mis marcas' : 'Guardar marca'}
                  </button>
                )}
                {brandId && !owner && (
                  <button type="button" className={softButton} onClick={() => onEdit(brandId)}>
                    Ver ficha
                  </button>
                )}
                {cleanUrl(s.url) && (
                  <a href={cleanUrl(s.url)!} target="_blank" rel="noopener noreferrer" className={softButton}>
                    Ver la web
                  </a>
                )}
                {!brandId && (
                  <button type="button" onClick={() => dismiss(s)} disabled={saving !== null} className="h-11 px-2 text-[14px] text-[#6F5F50] underline underline-offset-4">
                    No me gusta
                  </button>
                )}
              </div>
            </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
