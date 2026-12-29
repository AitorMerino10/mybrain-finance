'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { BudgetType } from '@/lib/budgets'
import { acceptPartidas, findPartida, PARTIDA_TEMPLATES, relationsOfPartida, type PartidaKey } from '@/lib/starter-templates'

/**
 * Las cuatro partidas de ejemplo, con para qué sirve cada una y qué gastos van dentro. Se aceptan con un botón y
 * quedan relacionadas con las verticales de la familia. Cuando ya están todas, sirve de guía plegada.
 */
export default function PartidaSuggestions({
  idFamily,
  types,
  onAccepted,
}: {
  idFamily: string
  /** Partidas propias y no archivadas de la familia */
  types: BudgetType[]
  /** Se llama tras crear (también si falla a medias), para volver a leer partidas y relaciones */
  onAccepted: () => Promise<void> | void
}) {
  const missing = PARTIDA_TEMPLATES.filter((template) => !findPartida(types, template.key))
  // Se abre sola solo si aún no hay ninguna partida; después manda la persona
  const [toggled, setToggled] = useState<boolean | null>(null)
  const open = toggled ?? types.length === 0
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const accept = async (keys: PartidaKey[], savingKey: string) => {
    try {
      setSaving(savingKey)
      setError(null)
      setDone(null)
      // Al crear la primera dejaría de estar vacía y se plegaría sola
      setToggled(true)
      const { created, linked } = await acceptPartidas(supabase, idFamily, keys)
      setDone(
        `${created === 1 ? 'Partida creada' : `${created} partidas creadas`}. ` +
          (linked > 0
            ? `${linked === 1 ? 'Una subvertical ya está relacionada' : `${linked} subverticales ya están relacionadas`}.`
            : 'Cuando añadas verticales sugeridas se relacionarán solas.')
      )
      if (keys.length === missing.length) setToggled(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron crear las partidas')
    } finally {
      try {
        await onAccepted()
      } finally {
        setSaving(null)
      }
    }
  }

  return (
    <div className="space-y-2">
      {done && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          ✓ {done}
        </p>
      )}
      <section className={`overflow-hidden rounded-2xl border ${missing.length > 0 ? 'border-dashed border-[#0d9488]/40 bg-[#90EBD6]/10' : 'border-gray-100 bg-white shadow-sm'}`}>
        <button type="button" onClick={() => setToggled(!open)} aria-expanded={open} className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left">
          <span className="text-xl" aria-hidden>
            💡
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-gray-900">
              {missing.length === 0
                ? '¿Qué gasto va en cada partida?'
                : missing.length === 1
                  ? `Partida sugerida: ${missing[0].name}`
                  : `${missing.length} partidas sugeridas para empezar`}
            </span>
            <span className="block text-xs text-gray-600">Para qué es cada una y qué verticales van dentro</span>
          </span>
          <svg className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && (
          <div className="space-y-3 px-3 pb-3 sm:px-4 sm:pb-4">
            <p className="text-sm leading-relaxed text-gray-700">
              La <strong>vertical</strong> dice en qué gastas (Ocio, Facturas). La <strong>partida</strong> dice de qué bolsa de dinero sale. Cada subvertical tiene
              su partida, y al apuntar un gasto se elige sola.
            </p>
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {missing.length > 1 && (
              <button
                type="button"
                disabled={saving !== null}
                onClick={() => accept(missing.map((template) => template.key), 'all')}
                className="min-h-[44px] w-full rounded-xl bg-[#0d9488] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-50 sm:w-auto"
              >
                {saving === 'all' ? 'Añadiendo…' : `Añadir las ${missing.length}`}
              </button>
            )}
            <ul className="grid gap-3 md:grid-cols-2">
              {PARTIDA_TEMPLATES.map((template) => {
                const owned = findPartida(types, template.key)
                return (
                  <li key={template.key} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-xl" aria-hidden>
                        {template.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-tight text-gray-900">{owned?.ds_budget_type ?? template.name}</p>
                        <p className="text-xs text-gray-500">{template.periodicity === 'monthly' ? 'Un importe cada mes' : 'Un total para todo el año'}</p>
                      </div>
                      {owned ? (
                        <span className="shrink-0 text-xs font-semibold text-[#0d9488]">✓ La tienes</span>
                      ) : (
                        <button
                          type="button"
                          disabled={saving !== null}
                          onClick={() => accept([template.key], template.key)}
                          aria-label={`Añadir la partida ${template.name}`}
                          className="min-h-[44px] shrink-0 rounded-xl border border-[#0d9488] px-3.5 text-sm font-semibold text-[#0d9488] transition-colors hover:bg-[#90EBD6]/20 disabled:opacity-50"
                        >
                          {saving === template.key ? 'Añadiendo…' : 'Añadir'}
                        </button>
                      )}
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-gray-700">{template.purpose}</p>
                    <p className="mt-1 text-sm italic text-gray-500">{template.question}</p>
                    <ul className="mt-2.5 space-y-1 border-t border-gray-100 pt-2.5 text-xs leading-relaxed text-gray-600">
                      {relationsOfPartida(template.key).map(({ vertical, subs, all }) => (
                        <li key={vertical.key}>
                          <span className="font-semibold text-gray-900">
                            {vertical.emoji} {vertical.name}
                          </span>
                          {all ? ' (entera)' : `: ${subs.join(', ')}`}
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}
