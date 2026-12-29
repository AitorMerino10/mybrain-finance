'use client'

import BrandLoader from '@/components/BrandLoader'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import {
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  getAllCategoriesByFamily,
  getSubcategoriesByCategories,
  renameSubcategory,
  updateCategoriesOrder,
  updateCategory,
  type Category,
  type Subcategory,
} from '@/lib/categories'
import { linkNewSubcategories, missingSubTemplates, verticalEmoji } from '@/lib/starter-templates'
import CategoryModal from './CategoryModal'
import EmojiPicker from './verticals/EmojiPicker'
import VerticalSuggestions from './verticals/VerticalSuggestions'

type Kind = 'Income' | 'Expense'

/** Código de Postgres cuando algo no se puede borrar porque otras filas lo usan */
const IN_USE = '23503'
const isInUse = (err: unknown) => (err as { code?: string } | null)?.code === IN_USE

const isKind = (category: Category, kind: Kind) => (kind === 'Income' ? category.is_income : category.is_expense)

function VerticalCard({
  category,
  subs,
  editing,
  busy,
  isFirst,
  isLast,
  onToggleEdit,
  onRename,
  onEmoji,
  onMove,
  onDelete,
  onAddSub,
  onRenameSub,
  onDeleteSub,
}: {
  category: Category
  subs: Subcategory[]
  editing: boolean
  busy: boolean
  isFirst: boolean
  isLast: boolean
  onToggleEdit: () => void
  onRename: (name: string) => Promise<boolean>
  onEmoji: (emoji: string) => void
  onMove: (delta: -1 | 1) => void
  onDelete: () => void
  onAddSub: (name: string) => Promise<boolean>
  onRenameSub: (sub: Subcategory, name: string) => Promise<boolean>
  onDeleteSub: (sub: Subcategory) => void
}) {
  const [adding, setAdding] = useState(false)
  const [subName, setSubName] = useState('')
  const [pickingEmoji, setPickingEmoji] = useState(false)
  const ideas = category.is_expense ? missingSubTemplates(category.ds_category, subs.map((sub) => sub.ds_subcategory)) : []

  useEffect(() => {
    if (!editing) setPickingEmoji(false)
  }, [editing])

  const submitSub = async (name: string) => {
    if (name.trim() && (await onAddSub(name.trim()))) setSubName('')
  }

  const emojiClass = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl'
  return (
    <li className={`rounded-2xl border bg-white p-3.5 shadow-sm transition-colors sm:p-4 ${editing ? 'border-[#0d9488]' : 'border-gray-100'}`}>
      <div className="flex items-center gap-3">
        {editing ? (
          <button
            type="button"
            onClick={() => setPickingEmoji((value) => !value)}
            aria-expanded={pickingEmoji}
            aria-label={`Cambiar el icono de ${category.ds_category}`}
            className={`${emojiClass} bg-[#90EBD6]/30 ring-1 ring-[#0d9488]/40`}
          >
            {verticalEmoji(category)}
          </button>
        ) : (
          <span className={`${emojiClass} bg-gray-50`} aria-hidden>
            {verticalEmoji(category)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {editing ? (
            <NameInput value={category.ds_category} label="Nombre de la vertical" disabled={busy} onCommit={onRename} className="w-full px-3 py-2 font-semibold" />
          ) : (
            <>
              <h3 className="truncate font-semibold text-gray-900">{category.ds_category}</h3>
              <p className="text-xs text-gray-500">
                {subs.length === 0 ? 'Sin subverticales' : subs.length === 1 ? '1 subvertical' : `${subs.length} subverticales`}
              </p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleEdit}
          aria-label={editing ? `Terminar de editar ${category.ds_category}` : `Editar ${category.ds_category}`}
          className={`min-h-[44px] shrink-0 rounded-xl px-3 text-sm font-semibold transition-colors ${
            editing ? 'bg-[#0d9488] text-white hover:bg-teal-700' : 'text-[#0d9488] hover:bg-[#90EBD6]/20'
          }`}
        >
          {editing ? 'Listo' : 'Editar'}
        </button>
      </div>

      {pickingEmoji && (
        <div className="mt-3">
          <EmojiPicker
            value={verticalEmoji(category)}
            disabled={busy}
            onChange={(emoji) => {
              setPickingEmoji(false)
              onEmoji(emoji)
            }}
          />
        </div>
      )}

      {editing ? (
        <ul className="mt-3 space-y-1.5">
          {subs.map((sub) => (
            <li key={sub.id_subcategory} className="flex items-center gap-1">
              <NameInput
                value={sub.ds_subcategory}
                label={`Nombre de la subvertical ${sub.ds_subcategory}`}
                disabled={busy}
                onCommit={(name) => onRenameSub(sub, name)}
                className="min-w-0 flex-1 px-3 py-2"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => onDeleteSub(sub)}
                aria-label={`Eliminar ${sub.ds_subcategory}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-600"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {subs.map((sub) => (
            <span key={sub.id_subcategory} className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">
              {sub.ds_subcategory}
            </span>
          ))}
          {!adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              data-tour="nueva-subvertical"
              aria-label={`Añadir subvertical a ${category.ds_category}`}
              className="min-h-[36px] rounded-full border border-dashed border-[#0d9488]/60 px-3 text-xs font-semibold text-[#0d9488] hover:bg-[#90EBD6]/20"
            >
              + Subvertical
            </button>
          )}
        </div>
      )}

      {adding && !editing && (
        <div className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              submitSub(subName)
            }}
            className="flex gap-2"
          >
            <input
              autoFocus
              value={subName}
              onChange={(event) => setSubName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setAdding(false)
              }}
              placeholder="Nombre de la subvertical"
              aria-label={`Nueva subvertical de ${category.ds_category}`}
              className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-base focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#90EBD6] sm:text-sm"
            />
            <button type="submit" disabled={busy || !subName.trim()} className="min-h-[44px] rounded-xl bg-[#0d9488] px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50">
              Añadir
            </button>
          </form>
          <div className="flex flex-wrap items-center gap-1.5">
            {ideas.length > 0 && <span className="text-xs text-gray-500">Ideas:</span>}
            {ideas.map((idea) => (
              <button
                key={idea.name}
                type="button"
                disabled={busy}
                onClick={() => submitSub(idea.name)}
                className="min-h-[36px] rounded-full border border-dashed border-[#0d9488]/50 bg-white px-3 text-xs font-medium text-[#0d9488] hover:bg-[#90EBD6]/20 disabled:opacity-50"
              >
                + {idea.name}
              </button>
            ))}
            <button type="button" onClick={() => setAdding(false)} className="ml-auto min-h-[36px] px-2 text-xs font-medium text-gray-500 hover:text-gray-800">
              Cerrar
            </button>
          </div>
        </div>
      )}

      {editing && (
        <div className="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3">
          <button
            type="button"
            disabled={busy || isFirst}
            onClick={() => onMove(-1)}
            aria-label={`Subir ${category.ds_category}`}
            className="min-h-[44px] rounded-xl border border-gray-200 px-3 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-30"
          >
            ↑ Subir
          </button>
          <button
            type="button"
            disabled={busy || isLast}
            onClick={() => onMove(1)}
            aria-label={`Bajar ${category.ds_category}`}
            className="min-h-[44px] rounded-xl border border-gray-200 px-3 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-30"
          >
            ↓ Bajar
          </button>
          <button type="button" disabled={busy} onClick={onDelete} className="ml-auto min-h-[44px] rounded-xl px-3 text-sm font-medium text-red-600 hover:bg-red-50">
            Eliminar vertical
          </button>
        </div>
      )}
    </li>
  )
}

/** Campo que guarda al salir o con Enter, y vuelve al nombre anterior si está vacío o falla. */
function NameInput({
  value,
  label,
  disabled,
  onCommit,
  className,
}: {
  value: string
  label: string
  disabled: boolean
  onCommit: (name: string) => Promise<boolean>
  className: string
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = async () => {
    const next = draft.trim()
    if (!next || next === value || !(await onCommit(next))) setDraft(value)
  }
  return (
    <input
      value={draft}
      aria-label={label}
      readOnly={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
      }}
      className={`${className} rounded-xl border border-gray-200 bg-white text-base text-gray-900 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#90EBD6] sm:text-sm`}
    />
  )
}

/** Verticales y subverticales de la familia: sugerencias para empezar, y crear, renombrar, ordenar o borrar las propias. */
export default function CategoryManager({ idFamily }: { idFamily: string }) {
  const [all, setAll] = useState<Category[]>([])
  const [subsByCategory, setSubsByCategory] = useState<Record<string, Subcategory[]>>({})
  const [kind, setKind] = useState<Kind>('Expense')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const categories = await getAllCategoriesByFamily(supabase, idFamily)
      const subs = await getSubcategoriesByCategories(supabase, categories.map((category) => category.id_category))
      setAll(categories)
      setSubsByCategory(subs)
    } catch (err) {
      console.error('Error al cargar verticales:', err)
      setError('No se pudieron cargar las verticales. Recarga la página.')
    } finally {
      setLoading(false)
    }
  }, [idFamily])

  useEffect(() => {
    load()
  }, [load])

  const run = async (action: () => Promise<unknown>, failure: string): Promise<boolean> => {
    try {
      setBusy(true)
      setError(null)
      await action()
      await load()
      return true
    } catch (err) {
      console.error(failure, err)
      setError(failure)
      return false
    } finally {
      setBusy(false)
    }
  }

  // Los nombres se guardan al salir del campo, a menudo pulsando otro botón: no se bloquea la pantalla o ese toque se perdería
  const rename = async (action: () => Promise<unknown>, failure: string): Promise<boolean> => {
    try {
      setError(null)
      await action()
      await load()
      return true
    } catch (err) {
      console.error(failure, err)
      setError(failure)
      return false
    }
  }

  const visible = all.filter((category) => isKind(category, kind))
  const expenseNames = all.filter((category) => category.is_expense).map((category) => category.ds_category)

  const remove = async (what: string, action: () => Promise<void>) => {
    try {
      setBusy(true)
      setError(null)
      await action()
      await load()
    } catch (err) {
      setError(
        isInUse(err)
          ? `«${what}» ya tiene movimientos o controles de gasto, así que no se puede eliminar. Puedes cambiarle el nombre.`
          : `No se pudo eliminar «${what}». Inténtalo de nuevo.`
      )
    } finally {
      setBusy(false)
    }
  }

  const move = (index: number, delta: -1 | 1) => {
    const next = [...visible]
    const [moved] = next.splice(index, 1)
    next.splice(index + delta, 0, moved)
    return run(
      () => updateCategoriesOrder(supabase, next.map((category, position) => ({ id_category: category.id_category, id_order: position + 1 }))),
      'No se pudo cambiar el orden.'
    )
  }

  if (loading) return <BrandLoader theme="finance" />

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xl">
          <h2 className="text-xl font-bold text-gray-900">Verticales</h2>
          <p className="mt-1 text-sm leading-relaxed text-gray-600">
            Sirven para saber en qué se va el dinero. La <strong>vertical</strong> es el tema y la <strong>subvertical</strong>, el detalle: en{' '}
            <span className="whitespace-nowrap font-medium text-gray-900">🍽️ Ocio › Comer fuera</span>, Ocio es la vertical.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          data-tour="nueva-vertical"
          className="min-h-[44px] shrink-0 rounded-xl bg-[#0d9488] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
        >
          + Nueva vertical
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 sm:inline-grid sm:w-64">
        {(
          [
            ['Expense', 'Gastos'],
            ['Income', 'Ingresos'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => {
              setKind(value)
              setEditingId(null)
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold transition ${kind === value ? 'bg-white text-[#0d9488] shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}

      {kind === 'Expense' && <VerticalSuggestions idFamily={idFamily} existingNames={expenseNames} defaultOpen={expenseNames.length < 4} onAccepted={load} />}

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
          {kind === 'Income'
            ? 'Aún no tienes verticales de ingresos. Crea la primera, por ejemplo «Nómina».'
            : 'Aún no tienes verticales. Añade alguna de las sugeridas o crea la tuya.'}
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 lg:items-start">
          {visible.map((category, index) => (
            <VerticalCard
              key={category.id_category}
              category={category}
              subs={subsByCategory[category.id_category] ?? []}
              editing={editingId === category.id_category}
              busy={busy}
              isFirst={index === 0}
              isLast={index === visible.length - 1}
              onToggleEdit={() => setEditingId((current) => (current === category.id_category ? null : category.id_category))}
              onRename={(name) =>
                rename(() => updateCategory(supabase, category.id_category, { ds_category: name }), 'No se pudo cambiar el nombre. ¿Ya tienes otra vertical que se llame así?')
              }
              onEmoji={(emoji) => run(() => updateCategory(supabase, category.id_category, { ds_icon: emoji }), 'No se pudo cambiar el icono.')}
              onMove={(delta) => move(index, delta)}
              onDelete={() => {
                if (!window.confirm(`¿Eliminar «${category.ds_category}» y todas sus subverticales?`)) return
                remove(category.ds_category, () => deleteCategory(supabase, category.id_category))
              }}
              onAddSub={(name) =>
                run(async () => {
                  const created = await createSubcategory(supabase, { ds_subcategory: name, id_category: category.id_category })
                  if (category.is_expense) await linkNewSubcategories(supabase, category, [created], { onlyExact: true })
                }, 'No se pudo añadir la subvertical. Inténtalo de nuevo.')
              }
              onRenameSub={(sub, name) => rename(() => renameSubcategory(supabase, sub.id_subcategory, name), 'No se pudo cambiar el nombre.')}
              onDeleteSub={(sub) => {
                if (!window.confirm(`¿Eliminar «${sub.ds_subcategory}»?`)) return
                remove(sub.ds_subcategory, () => deleteSubcategory(supabase, sub.id_subcategory))
              }}
            />
          ))}
        </ul>
      )}

      <CategoryModal isOpen={creating} onClose={() => setCreating(false)} onCategoryCreated={load} idFamily={idFamily} transactionType={kind} />
    </div>
  )
}
