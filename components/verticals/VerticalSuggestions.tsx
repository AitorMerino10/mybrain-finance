'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { createVertical, missingVerticalTemplates, type VerticalTemplate } from '@/lib/starter-templates'

/**
 * Verticales de ejemplo listas para aceptar. Se ven como sugerencias (borde discontinuo): se pueden quitar
 * subverticales antes de añadirlas y no se crea nada hasta pulsar el botón.
 */
export default function VerticalSuggestions({
  idFamily,
  existingNames,
  defaultOpen = true,
  onAccepted,
}: {
  idFamily: string
  /** Verticales que ya tiene la familia: no se vuelven a sugerir */
  existingNames: string[]
  defaultOpen?: boolean
  /** Se llama tras crear (también si falla a medias), para volver a leer lo que haya */
  onAccepted: () => Promise<void> | void
}) {
  const [open, setOpen] = useState(defaultOpen)
  const [removed, setRemoved] = useState<Record<string, string[]>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const templates = missingVerticalTemplates(existingNames)

  if (templates.length === 0) return null

  const chosenSubs = (template: VerticalTemplate) =>
    template.subs.map((sub) => sub.name).filter((name) => !(removed[template.key] ?? []).includes(name))

  const toggleSub = (key: string, name: string) =>
    setRemoved((current) => {
      const list = current[key] ?? []
      return { ...current, [key]: list.includes(name) ? list.filter((item) => item !== name) : [...list, name] }
    })

  const accept = async (list: VerticalTemplate[], savingKey: string) => {
    try {
      setSaving(savingKey)
      setError(null)
      for (const template of list) {
        await createVertical(supabase, {
          idFamily,
          name: template.name,
          emoji: template.emoji,
          type: 'Expense',
          subs: chosenSubs(template),
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron añadir las verticales')
    } finally {
      try {
        await onAccepted()
      } finally {
        setSaving(null)
      }
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-dashed border-[#0d9488]/40 bg-[#90EBD6]/10">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left">
        <span className="text-xl" aria-hidden>
          💡
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-gray-900">
            {templates.length === 1 ? '1 vertical sugerida' : `${templates.length} verticales sugeridas`}
          </span>
          <span className="block text-xs text-gray-600">
            {open ? 'Toca una subvertical para quitarla. Luego podrás cambiarlo todo.' : 'Ideas para completar las tuyas'}
          </span>
        </span>
        <svg className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="space-y-3 px-3 pb-3 sm:px-4 sm:pb-4">
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {templates.length > 1 && (
            <button
              type="button"
              disabled={saving !== null}
              onClick={() => accept(templates, 'all')}
              className="min-h-[44px] w-full rounded-xl bg-[#0d9488] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-50 sm:w-auto"
            >
              {saving === 'all' ? 'Añadiendo…' : `Añadir las ${templates.length}`}
            </button>
          )}
          <ul className="grid gap-3 md:grid-cols-2">
            {templates.map((template) => {
              const chosen = chosenSubs(template)
              return (
                <li key={template.key} className="flex flex-col rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-gray-100">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-xl" aria-hidden>
                      {template.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-tight text-gray-900">{template.name}</p>
                      <p className="text-xs text-gray-500">{template.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={saving !== null}
                      onClick={() => accept([template], template.key)}
                      aria-label={`Añadir la vertical ${template.name}`}
                      className="min-h-[44px] shrink-0 rounded-xl border border-[#0d9488] px-3.5 text-sm font-semibold text-[#0d9488] transition-colors hover:bg-[#90EBD6]/20 disabled:opacity-50"
                    >
                      {saving === template.key ? 'Añadiendo…' : 'Añadir'}
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {template.subs.map((sub) => {
                      const on = chosen.includes(sub.name)
                      return (
                        <button
                          key={sub.name}
                          type="button"
                          aria-pressed={on}
                          disabled={saving !== null}
                          onClick={() => toggleSub(template.key, sub.name)}
                          className={`min-h-[36px] rounded-full px-3 text-xs font-medium transition-colors ${
                            on ? 'bg-[#90EBD6]/30 text-teal-900' : 'bg-gray-50 text-gray-400 line-through ring-1 ring-inset ring-gray-200'
                          }`}
                        >
                          {sub.name}
                        </button>
                      )
                    })}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
