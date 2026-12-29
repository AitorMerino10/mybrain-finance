'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getCategoriesByType } from '@/lib/categories'
import { createVertical, normalizeName, VERTICAL_TEMPLATES } from '@/lib/starter-templates'
import EmojiPicker from '../verticals/EmojiPicker'
import { AddName, Explain, Footer, useSaving, type StepProps } from './guide-ui'

type Draft = { id: string; name: string; emoji: string; on: boolean; own: boolean; subs: Array<{ name: string; on: boolean }> }

const fromTemplates = (): Draft[] =>
  VERTICAL_TEMPLATES.map((item) => ({ id: item.key, name: item.name, emoji: item.emoji, on: true, own: false, subs: item.subs.map((sub) => ({ name: sub.name, on: true })) }))

const same = (a: string, b: string) => normalizeName(a) === normalizeName(b)

export function VerticalsStep({ idFamily, onSaved, onSkip }: StepProps) {
  const [drafts, setDrafts] = useState<Draft[]>(fromTemplates)
  const [pickingFor, setPickingFor] = useState<string | null>(null)
  const { busy, error, save } = useSaving()

  const change = (id: string, patch: (draft: Draft) => Draft) => setDrafts((all) => all.map((item) => (item.id === id ? patch(item) : item)))
  const chosen = drafts.filter((item) => item.on)
  const empty = chosen.find((item) => !item.subs.some((sub) => sub.on))
  const subCount = chosen.reduce((sum, item) => sum + item.subs.filter((sub) => sub.on).length, 0)

  const create = () =>
    save(async () => {
      // Se vuelve a leer: si antes se quedó a medias, no se repiten las ya creadas
      const existing = await getCategoriesByType(supabase, idFamily, 'Expense')
      for (const item of chosen.filter((draft) => !existing.some((category) => same(category.ds_category, draft.name))))
        await createVertical(supabase, { idFamily, name: item.name, emoji: item.emoji, type: 'Expense', subs: item.subs.filter((sub) => sub.on).map((sub) => sub.name) })
      await onSaved()
    }, 'No se pudieron crear. Inténtalo de nuevo.')

  return (
    <>
      <Explain>
        Una <strong>vertical</strong> es el tema del gasto y la <strong>subvertical</strong>, el detalle. Una cena va a{' '}
        <span className="whitespace-nowrap font-semibold">🍽️ Ocio › Comer fuera</span>. Así sabrás en qué se te va el dinero.
      </Explain>
      <p className="mb-3 text-sm text-gray-600">Toca para quitar lo que no uses y añade lo tuyo.</p>

      <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0 xl:grid-cols-3">
        {drafts.map((item) => (
          <li key={item.id} className={`rounded-2xl border-2 p-3 transition-colors ${item.on ? 'border-[#0d9488]/40 bg-white' : 'border-gray-100 bg-gray-50'}`}>
            <div className="flex items-center gap-3">
              {item.own ? (
                <button type="button" onClick={() => setPickingFor(pickingFor === item.id ? null : item.id)} aria-label={`Cambiar el icono de ${item.name}`} className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-2xl">
                  {item.emoji}
                </button>
              ) : (
                <span className={`flex h-11 w-11 items-center justify-center text-2xl ${item.on ? '' : 'opacity-40'}`} aria-hidden>
                  {item.emoji}
                </span>
              )}
              <button
                type="button"
                role="checkbox"
                aria-checked={item.on}
                aria-label={item.name}
                disabled={busy}
                onClick={() => change(item.id, (draft) => ({ ...draft, on: !draft.on }))}
                className="flex min-h-[44px] flex-1 items-center justify-between gap-3 text-left"
              >
                <span className={`font-semibold ${item.on ? 'text-gray-900' : 'text-gray-500'}`}>{item.name}</span>
                <span aria-hidden className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${item.on ? 'bg-[#0d9488] text-white' : 'border-2 border-gray-300'}`}>
                  {item.on ? '✓' : ''}
                </span>
              </button>
            </div>
            {pickingFor === item.id && (
              <div className="mt-2">
                <EmojiPicker
                  value={item.emoji}
                  onChange={(emoji) => {
                    change(item.id, (draft) => ({ ...draft, emoji }))
                    setPickingFor(null)
                  }}
                />
              </div>
            )}
            {item.on && (
              <div className="mt-2 flex flex-wrap gap-2">
                {item.subs.map((sub) => (
                  <button
                    key={sub.name}
                    type="button"
                    aria-pressed={sub.on}
                    disabled={busy}
                    onClick={() => change(item.id, (draft) => ({ ...draft, subs: draft.subs.map((other) => (other.name === sub.name ? { ...other, on: !other.on } : other)) }))}
                    className={`min-h-[40px] rounded-full px-3.5 text-sm transition-colors ${sub.on ? 'bg-[#90EBD6]/35 font-medium text-teal-900' : 'bg-gray-100 text-gray-500 line-through'}`}
                  >
                    {sub.name}
                  </button>
                ))}
                <AddName
                  label="Subvertical"
                  placeholder={`Subvertical de ${item.name}`}
                  onAdd={(name) => {
                    if (item.subs.some((sub) => same(sub.name, name))) return 'Ya está en esta vertical.'
                    change(item.id, (draft) => ({ ...draft, subs: [...draft.subs, { name, on: true }] }))
                    return null
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <AddName
          label="Crear otra vertical"
          placeholder="Nombre, por ejemplo Mascotas"
          className="min-h-[52px] w-full rounded-2xl"
          onAdd={(name) => {
            if (drafts.some((item) => same(item.name, name))) return 'Ya tienes una vertical con ese nombre.'
            setDrafts((all) => [...all, { id: crypto.randomUUID(), name, emoji: '🗂️', on: true, own: true, subs: [] }])
            return null
          }}
        />
      </div>
      <p className="mb-2 mt-4 text-center text-sm text-gray-500">Luego podrás crear más o cambiarlas en Configuración.</p>
      <Footer
        label={empty ? `Añade una subvertical a ${empty.name}` : `Crear ${chosen.length} ${chosen.length === 1 ? 'vertical' : 'verticales'} y ${subCount} ${subCount === 1 ? 'subvertical' : 'subverticales'}`}
        onClick={create}
        disabled={chosen.length === 0 || empty !== undefined}
        busy={busy}
        error={error}
        onSkip={onSkip}
      />
    </>
  )
}
