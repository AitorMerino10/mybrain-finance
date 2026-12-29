'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { createVertical, VERTICAL_TEMPLATES, type VerticalTemplate } from '@/lib/starter-templates'
import EmojiPicker from '@/components/verticals/EmojiPicker'
import type { Category } from '@/types/transactions'

interface CategoryModalProps {
  isOpen: boolean
  onClose: () => void
  onCategoryCreated: (category: Category) => void
  idFamily: string
  transactionType: 'Income' | 'Expense'
}

const inputClass =
  'block w-full rounded-xl border border-gray-200 px-4 py-3 text-base focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]'

/** Crear una vertical de una vez: nombre, icono y sus subverticales, con ideas para no partir de cero. */
export default function CategoryModal({ isOpen, onClose, onCategoryCreated, idFamily, transactionType }: CategoryModalProps) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState<string | null>(null)
  const [pickingEmoji, setPickingEmoji] = useState(false)
  const [subs, setSubs] = useState<string[]>([])
  const [subDraft, setSubDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setName('')
    setEmoji(null)
    setPickingEmoji(false)
    setSubs([])
    setSubDraft('')
    setError(null)
  }, [isOpen])

  if (!isOpen) return null

  const isExpense = transactionType === 'Expense'
  const withDraft = (): string[] => {
    const draft = subDraft.trim()
    return draft && !subs.some((sub) => sub.toLowerCase() === draft.toLowerCase()) ? [...subs, draft] : subs
  }
  const addSub = () => {
    setSubs(withDraft())
    setSubDraft('')
  }
  const applyIdea = (template: VerticalTemplate) => {
    setName(template.name)
    setEmoji(template.emoji)
    setSubs(template.subs.map((sub) => sub.name))
    setError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    // El modal vive dentro del formulario de gastos: que no se envíe también aquel
    event.stopPropagation()
    if (!name.trim()) return
    try {
      setLoading(true)
      setError(null)
      const { category } = await createVertical(supabase, { idFamily, name, emoji, type: transactionType, subs: withDraft() })
      onCategoryCreated(category)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la vertical')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Nueva vertical" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Nueva vertical de {isExpense ? 'gasto' : 'ingreso'}</h2>
            <p className="mt-0.5 text-sm text-gray-500">
              {isExpense ? 'El tema general del gasto. Dentro van los detalles: Ocio › Restaurantes.' : 'De dónde viene el dinero: Nómina, Alquileres…'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {isExpense && (
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700">Parte de una idea</p>
              <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                {VERTICAL_TEMPLATES.map((template) => (
                  <button
                    key={template.key}
                    type="button"
                    disabled={loading}
                    onClick={() => applyIdea(template)}
                    className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-3 text-sm transition-colors ${
                      name === template.name ? 'border-[#0d9488] bg-[#90EBD6]/30 font-semibold text-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {template.emoji} {template.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="categoryName" className="mb-2 block text-sm font-medium text-gray-700">
              Nombre e icono
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPickingEmoji((value) => !value)}
                aria-expanded={pickingEmoji}
                aria-label="Elegir icono"
                className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-2xl hover:bg-gray-100"
              >
                {emoji ?? '🗂️'}
              </button>
              <input
                id="categoryName"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                placeholder={isExpense ? 'Ej.: Mascotas' : 'Ej.: Nómina'}
                disabled={loading}
              />
            </div>
            {pickingEmoji && (
              <div className="mt-2">
                <EmojiPicker
                  value={emoji}
                  onChange={(value) => {
                    setEmoji(value)
                    setPickingEmoji(false)
                  }}
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="newSubcategory" className="mb-1 block text-sm font-medium text-gray-700">
              Subverticales <span className="font-normal text-gray-400">(opcional)</span>
            </label>
            {subs.length > 0 && (
              <ul className="mb-2 flex flex-wrap gap-1.5">
                {subs.map((sub) => (
                  <li key={sub} className="inline-flex items-center rounded-full bg-[#90EBD6]/30 pl-3 text-sm text-teal-900">
                    {sub}
                    <button
                      type="button"
                      onClick={() => setSubs((current) => current.filter((item) => item !== sub))}
                      aria-label={`Quitar ${sub}`}
                      className="flex h-9 w-9 items-center justify-center text-teal-700/60 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <input
                id="newSubcategory"
                value={subDraft}
                onChange={(event) => setSubDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  addSub()
                }}
                className={inputClass}
                placeholder={isExpense ? 'Ej.: Veterinario' : 'Ej.: Bonus'}
                disabled={loading}
              />
              <button
                type="button"
                onClick={addSub}
                disabled={!subDraft.trim()}
                className="shrink-0 rounded-xl border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              >
                Añadir
              </button>
            </div>
          </div>

          {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}

          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="min-h-[48px] w-full rounded-xl bg-[#0d9488] px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Creando…' : 'Crear vertical'}
          </button>
        </form>
      </div>
    </div>
  )
}
