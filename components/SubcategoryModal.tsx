'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { createSubcategory, getSubcategoriesByCategory } from '@/lib/categories'
import { linkNewSubcategories, missingSubTemplates } from '@/lib/starter-templates'
import type { Subcategory } from '@/types/transactions'

interface SubcategoryModalProps {
  isOpen: boolean
  onClose: () => void
  onSubcategoryCreated: (subcategory: Subcategory) => void
  idCategory: string
  categoryName: string
}

/** Crear una subvertical dentro de una vertical, con ideas según la vertical. */
export default function SubcategoryModal({ isOpen, onClose, onSubcategoryCreated, idCategory, categoryName }: SubcategoryModalProps) {
  const [name, setName] = useState('')
  const [ideas, setIdeas] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !idCategory) return
    setName('')
    setError(null)
    setIdeas([])
    let active = true
    getSubcategoriesByCategory(supabase, idCategory)
      .then((existing) => {
        if (active) setIdeas(missingSubTemplates(categoryName, existing.map((sub) => sub.ds_subcategory)).map((sub) => sub.name))
      })
      .catch(() => {
        // Sin ideas: se puede escribir el nombre igual
      })
    return () => {
      active = false
    }
  }, [isOpen, idCategory, categoryName])

  if (!isOpen) return null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (!name.trim()) return
    try {
      setLoading(true)
      setError(null)
      const created = await createSubcategory(supabase, { ds_subcategory: name.trim(), id_category: idCategory })
      const { data: category } = await supabase.from('pml_dim_category').select('id_family, ds_category, is_expense').eq('id_category', idCategory).single()
      if (category?.is_expense) await linkNewSubcategories(supabase, category, [created], { onlyExact: true })
      onSubcategoryCreated(created)
      onClose()
    } catch (err) {
      console.error('Error al crear subvertical:', err)
      setError('No se pudo crear la subvertical. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Nueva subvertical" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Nueva subvertical</h2>
            <p className="mt-0.5 text-sm text-gray-500">
              Un detalle dentro de <strong className="font-semibold text-gray-900">{categoryName}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {ideas.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {ideas.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setName(idea)}
                  className={`min-h-[40px] rounded-full border px-3 text-sm transition-colors ${
                    name === idea ? 'border-[#0d9488] bg-[#90EBD6]/30 font-semibold text-gray-900' : 'border-dashed border-[#0d9488]/50 text-[#0d9488] hover:bg-[#90EBD6]/15'
                  }`}
                >
                  {idea}
                </button>
              ))}
            </div>
          )}
          <input
            aria-label="Nombre de la subvertical"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="block w-full rounded-xl border border-gray-200 px-4 py-3 text-base focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]"
            placeholder="Nombre de la subvertical"
            disabled={loading}
          />
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="min-h-[48px] w-full rounded-xl bg-[#0d9488] px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Creando…' : 'Crear subvertical'}
          </button>
        </form>
      </div>
    </div>
  )
}
