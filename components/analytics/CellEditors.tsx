'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import PlacePicker from '@/components/PlacePicker'
import TagModal from '@/components/TagModal'
import TagPicker from '@/components/TagPicker'
import { useUsualPlaces } from '@/components/useUsualPlaces'
import {
  budgetTypesForUsers,
  getBudgetSubtypes,
  getBudgetTypes,
  getSubcategoryBudgetDefaults,
  getUserBudgetHistory,
  type BudgetSubtype,
  type BudgetType,
  type CurrentUserBudget,
  type SubcategoryBudgetDefault,
} from '@/lib/budgets'
import { getSubcategoriesByCategory } from '@/lib/categories'
import type { FamilyMember } from '@/lib/family'
import { placeFromTransaction, type PlaceValue } from '@/lib/places'
import { supabase } from '@/lib/supabase'
import { usersHaveBudgets } from '@/lib/transaction-budget-rules'
import type { InlineChange } from '@/lib/transaction-inline-edit'
import type { TransactionWithRelations } from '@/lib/transactions'
import type { Category, Subcategory, Tag } from '@/types/transactions'

/** Lo que recibe el editor de cualquier columna. `onSave` guarda; si falla, el editor sigue abierto con `error`. */
export interface CellEditorProps {
  transaction: TransactionWithRelations
  saving: boolean
  error: string | null
  onSave: (change: InlineChange) => void
  onCancel: () => void
}

// 16 px en el móvil: con menos, el iPhone hace zoom al tocar el campo
const FIELD_CLASS =
  'block w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#90EBD6]/40 disabled:bg-gray-100 sm:py-2 sm:text-sm'

/** Panel flotante junto a la celda (en el móvil, arriba y a todo lo ancho para que no lo tape el teclado). */
export function CellPopover({
  title,
  anchor,
  height,
  busy,
  onClose,
  children,
}: {
  title: string
  anchor: DOMRect
  /** Alto aproximado que necesita, para que quepa en la pantalla */
  height: number
  busy: boolean
  onClose: () => void
  children: ReactNode
}) {
  const closeRef = useRef(onClose)
  closeRef.current = busy ? () => undefined : onClose

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const isDesktop = window.innerWidth >= 640
  const width = 360
  const top = Math.max(8, Math.min(anchor.bottom + 4, window.innerHeight - height - 8))
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8))

  return createPortal(
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-black/30 sm:bg-transparent" onClick={() => closeRef.current()} />
      <div
        role="dialog"
        aria-label={title}
        className="absolute inset-x-3 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-4 shadow-xl sm:inset-x-auto"
        style={
          isDesktop
            ? { top, left, width, maxHeight: window.innerHeight - top - 8 }
            : { top: 'calc(env(safe-area-inset-top) + 0.75rem)', maxHeight: '85dvh' }
        }
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={() => closeRef.current()}
            aria-label="Cerrar"
            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}

function EditorFooter({
  saving,
  error,
  disabled = false,
  onSave,
  onCancel,
}: {
  saving: boolean
  error: string | null
  disabled?: boolean
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div className="mt-4">
      {error && (
        <p role="alert" className="mb-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="min-h-[44px] rounded-lg px-4 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50 sm:min-h-[36px]"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving || disabled}
          className="min-h-[44px] rounded-lg bg-[#0d9488] px-4 text-sm font-semibold text-white hover:bg-[#0f766e] disabled:opacity-50 sm:min-h-[36px]"
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  )
}

/** Texto editable dentro de la propia celda: Intro o salir guardan, Escape cancela. */
export function InlineTextEditor({
  initialValue,
  label,
  numeric = false,
  saving,
  error,
  onCommit,
  onCancel,
}: {
  initialValue: string
  label: string
  numeric?: boolean
  saving: boolean
  error: string | null
  onCommit: (value: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState(initialValue)
  const inputRef = useRef<HTMLInputElement>(null)
  // Escape cierra la celda y eso también dispara `blur`: no debe guardar
  const cancelledRef = useRef(false)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const commit = () => {
    if (cancelledRef.current || saving) return
    if (value === initialValue) onCancel()
    else onCommit(value)
  }

  return (
    <div className={numeric ? 'w-28' : 'w-56'}>
      <input
        ref={inputRef}
        type="text"
        inputMode={numeric ? 'decimal' : undefined}
        value={value}
        readOnly={saving}
        aria-label={label}
        aria-invalid={Boolean(error)}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          } else if (event.key === 'Escape') {
            cancelledRef.current = true
            onCancel()
          }
        }}
        className={`${FIELD_CLASS} ${numeric ? 'text-right' : ''} ${saving ? 'opacity-60' : ''}`}
      />
      {error && (
        <p role="alert" className="mt-1 whitespace-normal text-left text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}

export function DateEditor({ transaction, saving, error, onSave, onCancel }: CellEditorProps) {
  const originalDate = transaction.dt_date.slice(0, 10)
  const [date, setDate] = useState(originalDate)
  const [month, setMonth] = useState(transaction.ds_month_declared)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  const changed = date !== originalDate || month !== transaction.ds_month_declared

  return (
    <>
      <label className="block text-xs font-medium text-gray-600">
        Fecha
        <input type="date" value={date} disabled={saving} onChange={(event) => setDate(event.target.value)} className={`${FIELD_CLASS} mt-1`} />
      </label>
      <label className="mt-3 block text-xs font-medium text-gray-600">
        Mes declarado (AAAA-MM)
        <input
          type="text"
          inputMode="numeric"
          placeholder="2026-12"
          maxLength={7}
          value={month}
          disabled={saving}
          onChange={(event) => setMonth(event.target.value.replace(/[^0-9-]/g, ''))}
          className={`${FIELD_CLASS} mt-1`}
        />
      </label>
      {date.slice(0, 7) !== month && valid && (
        <p className="mt-2 text-xs text-amber-700">El movimiento cuenta en el mes declarado, no en el de la fecha.</p>
      )}
      <EditorFooter
        saving={saving}
        error={error}
        disabled={!valid}
        onCancel={onCancel}
        onSave={() => (changed ? onSave({ field: 'date', date, month }) : onCancel())}
      />
    </>
  )
}

export function UsersEditor({ transaction, familyMembers, saving, error, onSave, onCancel }: CellEditorProps & { familyMembers: FamilyMember[] }) {
  const current = transaction.users || []
  const [selected, setSelected] = useState<string[]>(current.map((user) => user.id_user))
  const amounts = current.map((user) => user.ft_amount_user)
  const uneven = amounts.length > 1 && Math.max(...amounts) - Math.min(...amounts) > 0.011
  const changed = selected.length !== current.length || current.some((user) => !selected.includes(user.id_user))

  return (
    <>
      <div className="space-y-1">
        {familyMembers.map((member) => (
          <label key={member.id_user} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-gray-50 sm:min-h-[36px]">
            <input
              type="checkbox"
              checked={selected.includes(member.id_user)}
              disabled={saving}
              onChange={(event) =>
                setSelected((prev) =>
                  event.target.checked ? [...prev, member.id_user] : prev.filter((id) => id !== member.id_user)
                )
              }
              className="h-4 w-4 rounded border-gray-300"
            />
            <span className="text-sm text-gray-800">{member.ds_user || member.ds_email || 'Sin nombre'}</span>
          </label>
        ))}
      </div>
      {uneven && changed && (
        <p className="mt-2 text-xs text-amber-700">Ahora está repartido a partes desiguales. Al cambiar las personas pasará a partes iguales.</p>
      )}
      <EditorFooter
        saving={saving}
        error={error}
        disabled={selected.length === 0}
        onCancel={onCancel}
        onSave={() => (changed ? onSave({ field: 'users', userIds: selected }) : onCancel())}
      />
    </>
  )
}

export function TagEditor({
  transaction,
  idFamily,
  tags,
  setTags,
  saving,
  error,
  onSave,
  onCancel,
}: CellEditorProps & { idFamily: string; tags: Tag[]; setTags: (update: (prev: Tag[]) => Tag[]) => void }) {
  const [showNew, setShowNew] = useState(false)

  // El buscador se abre al recibir el foco: así la lista sale sin otro toque
  useEffect(() => {
    document.getElementById('celda-tag')?.focus({ preventScroll: true })
  }, [])

  return (
    // Alto fijo: la lista del buscador se despliega dentro del panel
    <div className="min-h-[21rem]">
      <div className="flex gap-2">
        <TagPicker
          id="celda-tag"
          tags={tags}
          value={transaction.tag?.id_tag || null}
          disabled={saving}
          onChange={(idTag) => (idTag === (transaction.tag?.id_tag || null) ? onCancel() : onSave({ field: 'tag', idTag }))}
          onTagUpdated={(updated) => setTags((prev) => prev.map((tag) => (tag.id_tag === updated.id_tag ? updated : tag)))}
        />
        <button
          type="button"
          onClick={() => setShowNew(true)}
          disabled={saving}
          className="min-h-[44px] shrink-0 rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          + Nueva
        </button>
      </div>
      {saving && <p className="mt-2 text-sm text-gray-500">Guardando…</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      {showNew && (
        <TagModal
          isOpen
          idFamily={idFamily}
          onClose={() => setShowNew(false)}
          onTagCreated={(tag) => {
            setTags((prev) => [...prev, tag])
            setShowNew(false)
            onSave({ field: 'tag', idTag: tag.id_tag })
          }}
        />
      )}
    </div>
  )
}

export function PlaceEditor({ transaction, idFamily, saving, error, onSave, onCancel }: CellEditorProps & { idFamily: string }) {
  const original = useMemo(() => placeFromTransaction(transaction), [transaction])
  const [place, setPlace] = useState<PlaceValue | null>(original)
  const usual = useUsualPlaces(
    idFamily,
    transaction.transactionType === 'Expense' ? transaction.id_category : null,
    transaction.id_subcategory
  )
  const changed =
    (place?.latitude ?? null) !== (original?.latitude ?? null) ||
    (place?.longitude ?? null) !== (original?.longitude ?? null) ||
    (place?.name ?? null) !== (original?.name ?? null) ||
    (place?.placeId ?? null) !== (original?.placeId ?? null)

  return (
    <div className="flex min-h-[20rem] flex-col justify-between">
      <PlacePicker
        value={place}
        onChange={setPlace}
        disabled={saving}
        usualPlaces={usual.places}
        usualScope={usual.scope}
        knownPlaces={usual.knownPlaces}
      />
      <EditorFooter
        saving={saving}
        error={error}
        onCancel={onCancel}
        onSave={() => (changed ? onSave({ field: 'place', place }) : onCancel())}
      />
    </div>
  )
}

type BudgetData = {
  types: BudgetType[]
  subtypes: BudgetSubtype[]
  defaults: SubcategoryBudgetDefault[]
  versions: CurrentUserBudget[]
}

/** Categoría, subcategoría y partida van juntas: cambiar una puede obligar a cambiar las otras (igual que en el formulario). */
export function ClassificationEditor({
  transaction,
  idFamily,
  categories,
  focus,
  saving,
  error,
  onSave,
  onCancel,
}: CellEditorProps & { idFamily: string; categories: Category[]; focus: 'category' | 'subcategory' }) {
  const isExpense = transaction.transactionType === 'Expense'
  const [idCategory, setIdCategory] = useState(transaction.id_category || '')
  const [idSubcategory, setIdSubcategory] = useState(transaction.id_subcategory || '')
  const [idBudgetType, setIdBudgetType] = useState(transaction.id_budget_type || '')
  const [idBudgetSubtype, setIdBudgetSubtype] = useState(transaction.id_budget_subtype || '')
  const [subcategories, setSubcategories] = useState<Subcategory[] | null>(null)
  const [budget, setBudget] = useState<BudgetData | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const userIds = useMemo(() => (transaction.users || []).map((user) => user.id_user), [transaction.users])

  const options = categories.filter(
    (category) => (isExpense ? category.is_expense : category.is_income) || category.id_category === transaction.id_category
  )

  useEffect(() => {
    if (!isExpense) return
    let cancelled = false
    Promise.all([
      getBudgetTypes(supabase, idFamily),
      getBudgetSubtypes(supabase, idFamily, { includeArchived: true }),
      getSubcategoryBudgetDefaults(supabase, idFamily),
      getUserBudgetHistory(supabase, idFamily),
    ])
      .then(([types, { subtypes }, defaults, versions]) => {
        if (!cancelled) setBudget({ types, subtypes, defaults, versions })
      })
      .catch(() => {
        if (!cancelled) setLocalError('No se han podido cargar las partidas. Cierra y vuelve a intentarlo.')
      })
    return () => {
      cancelled = true
    }
  }, [idFamily, isExpense])

  useEffect(() => {
    setSubcategories(null)
    if (!idCategory) return
    let cancelled = false
    getSubcategoriesByCategory(supabase, idCategory)
      .then((rows) => {
        if (!cancelled) setSubcategories(rows)
      })
      .catch(() => {
        if (!cancelled) setLocalError('No se han podido cargar las subcategorías. Cierra y vuelve a intentarlo.')
      })
    return () => {
      cancelled = true
    }
  }, [idCategory])

  const changeCategory = (value: string) => {
    setIdCategory(value)
    setIdSubcategory('')
    setIdBudgetType('')
    setIdBudgetSubtype('')
    setLocalError(null)
  }

  const changeSubcategory = (value: string) => {
    setIdSubcategory(value)
    setLocalError(null)
    const budgetDefault = budget?.defaults.find((item) => item.id_subcategory === value)
    if (budgetDefault?.id_budget_type) {
      setIdBudgetType(budgetDefault.id_budget_type)
      setIdBudgetSubtype('')
    }
  }

  const visibleTypes = (budget?.types || []).filter(
    (type) => type.id_budget_type === idBudgetType || budgetTypesForUsers([type], userIds).length > 0
  )
  const visibleSubtypes = (budget?.subtypes || []).filter(
    (sub) => sub.id_budget_type === idBudgetType && (!sub.is_archived || sub.id_budget_subtype === idBudgetSubtype)
  )
  const ready = Boolean(idCategory) && subcategories !== null && (!isExpense || budget !== null)

  const save = () => {
    const changed =
      idCategory !== (transaction.id_category || '') ||
      idSubcategory !== (transaction.id_subcategory || '') ||
      idBudgetType !== (transaction.id_budget_type || '') ||
      idBudgetSubtype !== (transaction.id_budget_subtype || '')
    if (!changed) {
      onCancel()
      return
    }
    if (isExpense && !idBudgetType && usersHaveBudgets(budget?.versions || [], userIds)) {
      setLocalError('Selecciona una partida de presupuesto')
      return
    }
    setLocalError(null)
    onSave({
      field: 'classification',
      idCategory,
      idSubcategory: idSubcategory || null,
      idBudgetType: isExpense ? idBudgetType || null : null,
      idBudgetSubtype: isExpense ? idBudgetSubtype || null : null,
    })
  }

  return (
    <>
      <div className="space-y-3">
        <label className="block text-xs font-medium text-gray-600">
          Categoría
          <select
            aria-label="Categoría"
            autoFocus={focus === 'category'}
            value={idCategory}
            disabled={saving}
            onChange={(event) => changeCategory(event.target.value)}
            className={`${FIELD_CLASS} mt-1`}
          >
            {!idCategory && <option value="">Selecciona una categoría</option>}
            {options.map((category) => (
              <option key={category.id_category} value={category.id_category}>
                {category.ds_category}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-gray-600">
          Subcategoría
          <select
            aria-label="Subcategoría"
            autoFocus={focus === 'subcategory'}
            value={idSubcategory}
            // Con las partidas sin cargar no se podría poner la que toca por defecto
            disabled={saving || (isExpense && !budget)}
            onChange={(event) => changeSubcategory(event.target.value)}
            className={`${FIELD_CLASS} mt-1`}
          >
            <option value="">{subcategories === null && idCategory ? 'Cargando…' : 'Sin subcategoría'}</option>
            {/* Mientras carga la lista se sigue viendo la actual */}
            {subcategories === null && idSubcategory && (
              <option value={idSubcategory}>{transaction.subcategory?.ds_subcategory || 'Cargando…'}</option>
            )}
            {(subcategories || []).map((subcategory) => (
              <option key={subcategory.id_subcategory} value={subcategory.id_subcategory}>
                {subcategory.ds_subcategory}
              </option>
            ))}
          </select>
        </label>
        {isExpense && (
          <label className="block text-xs font-medium text-gray-600">
            Partida de presupuesto
            <select
              aria-label="Partida de presupuesto"
              value={idBudgetType}
              disabled={saving || !budget}
              onChange={(event) => {
                setIdBudgetType(event.target.value)
                setIdBudgetSubtype('')
                setLocalError(null)
              }}
              className={`${FIELD_CLASS} mt-1`}
            >
              <option value="">{budget ? 'Selecciona partida' : 'Cargando…'}</option>
              {visibleTypes.map((type) => (
                <option key={type.id_budget_type} value={type.id_budget_type}>
                  {type.ds_budget_type}
                </option>
              ))}
            </select>
          </label>
        )}
        {isExpense && visibleSubtypes.length > 0 && (
          <label className="block text-xs font-medium text-gray-600">
            Subpartida
            <select
              aria-label="Subpartida"
              value={idBudgetSubtype}
              disabled={saving}
              onChange={(event) => setIdBudgetSubtype(event.target.value)}
              className={`${FIELD_CLASS} mt-1`}
            >
              <option value="">Sin subpartida</option>
              {visibleSubtypes.map((sub) => (
                <option key={sub.id_budget_subtype} value={sub.id_budget_subtype}>
                  {sub.ds_budget_subtype}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <EditorFooter saving={saving} error={localError || error} disabled={!ready} onSave={save} onCancel={onCancel} />
    </>
  )
}
