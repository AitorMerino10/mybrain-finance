'use client'

import { useState } from 'react'
import { SUGGEST_DAILY_LIMIT, cleanUrl, nameKey } from '@/lib/fashion/constants'
import { saveSuggestion, setSuggestionStatus } from '@/lib/fashion/mutations'
import type { FashionData, FashionSuggestion, SuggestionStatus } from '@/lib/fashion/types'
import { withTimeout } from '@/lib/watches/mutations'
import { CategoryTag, ErrorText, Pill, PinIcon, PriceTag, cardClass, primaryButton, softButton } from './ui'
import { useReload } from './useFashionData'

const VIEWS: { status: SuggestionStatus; label: string; empty: string }[] = [
  { status: 'new', label: 'Por decidir', empty: 'No queda ninguna por decidir. Busca otras con el botón de arriba.' },
  { status: 'saved', label: 'Guardadas', empty: 'Todavía no has guardado ninguna.' },
  { status: 'dismissed', label: 'Descartadas', empty: 'No has descartado ninguna.' },
]

const foundOn = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })

/** Con `owner` se busca a partir de la ropa de otra persona, y todo es suyo: lo encontrado, lo guardado y lo descartado. */
export function SuggestionsTab({
  data,
  owner,
  onOpen,
}: {
  data: FashionData
  owner?: { id: string; name: string }
  onOpen: (brandId: string) => void
}) {
  const reload = useReload()
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<SuggestionStatus>('new')
  // Lo que se acaba de cambiar, sin esperar a los datos; se queda en su sitio hasta cambiar de lista
  const [changed, setChanged] = useState<Record<string, SuggestionStatus>>({})
  const [touched, setTouched] = useState<string[]>([])
  const [saving, setSaving] = useState<string | null>(null)

  // Guardada = está en la lista que se ve. Si solo está en la de otra persona, o se borró, se puede volver a guardar
  const brandOf = (s: FashionSuggestion) => data.brands.find((b) => nameKey(b.name) === nameKey(s.name))
  const all = data.suggestions.map((s) => ({
    ...s,
    status: changed[s.id] ?? (brandOf(s) ? 'saved' : s.status === 'dismissed' ? 'dismissed' : 'new'),
  }))
  const shown = all.filter((s) => s.status === view || touched.includes(s.id))

  function show(status: SuggestionStatus) {
    setView(status)
    setTouched([])
    setChanged({})
  }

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
      show('new')
      reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No ha podido ser. Prueba otra vez en un rato.')
    } finally {
      setBusy(false)
    }
  }

  async function change(s: FashionSuggestion, status: SuggestionStatus) {
    setSaving(s.id)
    setError(null)
    try {
      await withTimeout(status === 'saved' ? saveSuggestion(s, data.categories, owner) : setSuggestionStatus(s.id, status))
      setTouched((v) => [...v, s.id])
      setChanged((v) => ({ ...v, [s.id]: status }))
      reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar')
    } finally {
      setSaving(null)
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
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.01em]">{owner ? `Lo que he encontrado para ${owner.name}` : 'Lo que te he encontrado'}</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Qué lista ver">
          {VIEWS.map((v) => (
            <Pill key={v.status} active={view === v.status} onClick={() => show(v.status)}>
              {v.label} ({all.filter((s) => s.status === v.status).length})
            </Pill>
          ))}
        </div>
        <ErrorText>{error}</ErrorText>
        {shown.length === 0 && <p className="py-4 text-[16px] text-[#6F5F50]">{VIEWS.find((v) => v.status === view)!.empty}</p>}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((s) => {
            const url = cleanUrl(s.url)
            const brand = brandOf(s)
            return (
              <article key={s.id} className={`${cardClass} flex flex-col gap-3 p-5`}>
                <div>
                  <h3 className="break-words text-[20px] font-semibold leading-tight">{s.name}</h3>
                  <p className="mt-1 text-[14px] text-[#6F5F50]">Encontrada el {foundOn(s.createdAt)}</p>
                </div>
                {s.reason && <p className="text-[15px] leading-snug text-[#5F5042]">{s.reason}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {s.categories.map((name) => (
                    <CategoryTag key={name} name={name} />
                  ))}
                  <PriceTag tiers={s.priceTiers} />
                </div>
                {s.city && (
                  <p className="inline-flex items-center gap-1.5 text-[14px] text-[#6F5F50]">
                    <PinIcon className="h-4 w-4 text-[#CF6D2B]" />
                    {s.city}
                  </p>
                )}
                {s.status === 'saved' && (
                  <p role="status" className="text-[15px] font-medium text-[#4A5A1E]">
                    {owner ? `Guardada en las marcas de ${owner.name}` : 'Guardada en tus marcas'}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  {s.status === 'new' && (
                    <button type="button" className={`${primaryButton} !h-11 !px-4 !text-[15px]`} onClick={() => change(s, 'saved')} disabled={saving !== null}>
                      {saving === s.id ? 'Guardando…' : 'Guardar marca'}
                    </button>
                  )}
                  {s.status === 'saved' && brand && (
                    <button type="button" className={softButton} onClick={() => onOpen(brand.id)}>
                      Ver ficha
                    </button>
                  )}
                  {s.status === 'dismissed' && (
                    <button type="button" className={softButton} onClick={() => change(s, 'new')} disabled={saving !== null}>
                      Recuperar
                    </button>
                  )}
                  {url && (
                    <a href={url} target="_blank" rel="noopener noreferrer" className={softButton}>
                      Ver la web
                    </a>
                  )}
                  {s.status === 'new' && (
                    <button type="button" onClick={() => change(s, 'dismissed')} disabled={saving !== null} className="h-11 px-2 text-[14px] text-[#6F5F50] underline underline-offset-4">
                      No me gusta
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
