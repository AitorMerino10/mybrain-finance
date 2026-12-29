'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { formatCurrency, formatDate } from '@/lib/format'
import { checkBudgetAlerts } from '@/lib/push-client'
import type { FamilyMember } from '@/lib/family'
import { supabase } from '@/lib/supabase'
import { InlineEditError, parseAmountInput, saveInlineChange, type InlineChange } from '@/lib/transaction-inline-edit'
import type { TransactionWithRelations } from '@/lib/transactions'
import type { Category, Tag } from '@/types/transactions'
import {
  CellPopover,
  ClassificationEditor,
  DateEditor,
  InlineTextEditor,
  PlaceEditor,
  TagEditor,
  UsersEditor,
} from './CellEditors'

/** Fila de la tabla: una transacción puede ocupar varias si cada persona paga un importe distinto. */
export type DetailsRow = TransactionWithRelations & { ft_amount_user: number; uniqueKey: string }

type Field = 'date' | 'category' | 'subcategory' | 'tag' | 'place' | 'users' | 'comment' | 'amount'
type Editing = { rowKey: string; field: Field; anchor: DOMRect }

const FIELD_NAMES: Record<InlineChange['field'], string> = {
  date: 'la fecha',
  classification: 'la vertical',
  tag: 'la tag',
  place: 'la localización',
  users: 'las personas',
  comment: 'el comentario',
  amount: 'el importe',
}

const POPOVERS: Partial<Record<Field, { title: string; height: number }>> = {
  date: { title: 'Cambiar fecha', height: 290 },
  category: { title: 'Cambiar vertical', height: 400 },
  subcategory: { title: 'Cambiar subvertical', height: 400 },
  tag: { title: 'Cambiar tag', height: 430 },
  place: { title: 'Cambiar localización', height: 460 },
  users: { title: 'Cambiar personas', height: 260 },
}

const TH = 'whitespace-nowrap py-3 px-4 text-xs font-semibold text-gray-700'

/** Celda que se edita al tocarla. */
function EditableCell({
  label,
  align = 'left',
  className = '',
  empty,
  active,
  onEdit,
  children,
}: {
  label: string
  align?: 'left' | 'right'
  className?: string
  /** Texto de ayuda cuando no hay valor */
  empty?: string
  active: boolean
  onEdit: (anchor: DOMRect) => void
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={(event) => onEdit(event.currentTarget.getBoundingClientRect())}
      aria-label={label}
      title={label}
      className={`-mx-2 min-h-[44px] rounded-lg px-2 py-1 transition-colors hover:bg-[#90EBD6]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#90EBD6] sm:min-h-[32px] ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${active ? 'bg-[#90EBD6]/20 ring-2 ring-[#90EBD6]' : ''} ${className}`}
    >
      {children || <span className="whitespace-nowrap font-normal text-gray-400">{empty || '-'}</span>}
    </button>
  )
}

/** Tabla de Detalle de Analítica: cada dato se cambia desde su propia columna, sin abrir el registro. */
export default function DetailsTable({
  rows,
  idFamily,
  familyMembers,
  categories,
  tags: initialTags,
  onSaved,
  onReload,
  onEdit,
  onDelete,
}: {
  rows: DetailsRow[]
  idFamily: string
  familyMembers: FamilyMember[]
  categories: Category[]
  tags: Tag[]
  /** La transacción tal y como ha quedado guardada */
  onSaved: (transaction: TransactionWithRelations) => void
  /** Se ha guardado, pero hay que volver a pedir la lista para verlo */
  onReload: () => void
  onEdit: (transaction: TransactionWithRelations) => void
  onDelete: (idTransaction: string) => void
}) {
  const [tags, setTags] = useState(initialTags)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [editorError, setEditorError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)
  // Los guardados van de uno en uno: dos cambios seguidos en el mismo gasto no se pisan
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const editingRef = useRef<Editing | null>(null)
  editingRef.current = editing

  useEffect(() => {
    if (!savedNotice) return
    const timer = setTimeout(() => setSavedNotice(false), 2000)
    return () => clearTimeout(timer)
  }, [savedNotice])

  const open = (row: DetailsRow, field: Field, anchor: DOMRect) => {
    setEditorError(null)
    setEditing({ rowKey: row.uniqueKey, field, anchor })
  }
  const close = () => {
    setEditing(null)
    setEditorError(null)
  }

  const save = (row: DetailsRow, change: InlineChange) => {
    const origin = editingRef.current
    const key = origin ? `${origin.rowKey}:${origin.field}` : null
    // ¿Sigue abierta la misma celda, o ya se está editando otra?
    const stillOpen = () => origin !== null && editingRef.current === origin
    setSavingKey(key)
    setEditorError(null)
    setFailure(null)

    queueRef.current = queueRef.current.then(async () => {
      try {
        const updated = await saveInlineChange(supabase, { idFamily, idTransaction: row.id_transaction, change })
        if (stillOpen()) close()
        if (updated) {
          onSaved({
            ...updated,
            users: updated.users?.map((user) => ({
              ...user,
              ds_user: user.ds_user ?? familyMembers.find((member) => member.id_user === user.id_user)?.ds_user ?? null,
            })),
          })
        } else {
          onReload()
        }
        setSavedNotice(true)
        const affectsBudget = !['comment', 'tag', 'place'].includes(change.field)
        if (affectsBudget && row.transactionType === 'Expense') checkBudgetAlerts(idFamily)
      } catch (err) {
        console.error('Error al guardar desde la tabla:', err)
        const message = err instanceof InlineEditError ? err.message : 'No se ha guardado. Revisa la conexión e inténtalo de nuevo.'
        if (stillOpen()) setEditorError(message)
        else {
          const name = row.ds_comments || row.subcategory?.ds_subcategory || row.category?.ds_category || 'un movimiento'
          setFailure(`No se ha cambiado ${FIELD_NAMES[change.field]} de «${name}» (${formatDate(row.dt_date, 'long')}). ${message}`)
        }
      } finally {
        setSavingKey((current) => (current === key ? null : current))
      }
    })
  }

  const editingRow = editing ? rows.find((row) => row.uniqueKey === editing.rowKey) : undefined
  const popover = editing ? POPOVERS[editing.field] : undefined
  const isSaving = editing !== null && savingKey === `${editing.rowKey}:${editing.field}`

  const cell = (row: DetailsRow, field: Field) => ({
    active: editing?.rowKey === row.uniqueKey && editing.field === field,
    onEdit: (anchor: DOMRect) => open(row, field, anchor),
  })

  const editorProps = editingRow && {
    transaction: editingRow,
    saving: isSaving,
    error: editorError,
    onSave: (change: InlineChange) => save(editingRow, change),
    onCancel: close,
  }

  return (
    <>
      <p className="mb-2 text-xs text-gray-500">Toca cualquier dato para cambiarlo aquí mismo.</p>
      {failure && (
        <div role="alert" className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span>{failure}</span>
          <button type="button" onClick={() => setFailure(null)} aria-label="Cerrar aviso" className="px-1 text-red-500 hover:text-red-800">
            ✕
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className={`text-left ${TH}`}>Fecha</th>
              <th className={`text-left ${TH}`}>Tipo</th>
              <th className={`text-left ${TH}`}>Vertical</th>
              <th className={`text-left ${TH}`}>Subvertical</th>
              <th className={`text-left ${TH}`}>Comentario</th>
              <th className={`text-left ${TH}`}>Tag</th>
              <th className={`text-left ${TH}`}>Localización</th>
              <th className={`text-left ${TH}`}>Personas Afectadas</th>
              <th className={`text-right ${TH}`}>Importe</th>
              <th className={`text-right ${TH}`}>Importe por persona</th>
              <th className={`text-center ${TH}`}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={11} className="text-center py-8 text-sm text-gray-500">
                  No hay transacciones
                </td>
              </tr>
            ) : (
              rows.map((t, index) => {
                const isEditing = (field: Field) => editing?.rowKey === t.uniqueKey && editing.field === field
                const people = (t.users || []).map((user) => user.ds_user || 'Sin nombre').join(', ')
                const placeName = t.ds_place_name || t.ds_place_address || (t.ds_location_url ? 'Ubicación del pago' : '')
                return (
                  <tr key={t.uniqueKey} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="whitespace-nowrap py-2 px-4 text-sm text-gray-900">
                      <EditableCell label="Cambiar fecha" {...cell(t, 'date')}>
                        {formatDate(t.dt_date, 'long')}
                      </EditableCell>
                    </td>
                    <td className="py-2 px-4 text-sm">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          t.transactionType === 'Income' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {t.transactionType === 'Income' ? 'Ingreso' : 'Gasto'}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-sm text-gray-900">
                      <EditableCell label="Cambiar vertical" empty="+ Vertical" {...cell(t, 'category')}>
                        {t.category?.ds_category}
                      </EditableCell>
                    </td>
                    <td className="py-2 px-4 text-sm text-gray-900">
                      <EditableCell label="Cambiar subvertical" empty="+ Subvertical" {...cell(t, 'subcategory')}>
                        {t.subcategory?.ds_subcategory}
                      </EditableCell>
                    </td>
                    <td className="py-2 px-4 text-sm text-gray-900">
                      {isEditing('comment') ? (
                        <InlineTextEditor
                          label="Comentario"
                          initialValue={t.ds_comments || ''}
                          saving={isSaving}
                          error={editorError}
                          onCommit={(value) => save(t, { field: 'comment', comment: value })}
                          onCancel={close}
                        />
                      ) : (
                        <EditableCell label="Cambiar comentario" empty="+ Comentario" className="min-w-[8rem]" {...cell(t, 'comment')}>
                          {t.ds_comments}
                        </EditableCell>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-2 px-4 text-sm text-gray-900">
                      <EditableCell label="Cambiar tag" empty="+ Tag" {...cell(t, 'tag')}>
                        {t.tag && <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800">{t.tag.ds_tag}</span>}
                      </EditableCell>
                    </td>
                    <td className="py-2 px-4 text-sm text-gray-900">
                      <div className="flex items-center gap-2">
                        <EditableCell label="Cambiar localización" empty="+ Lugar" {...cell(t, 'place')}>
                          {placeName && <span className="block max-w-[12rem] truncate">{placeName}</span>}
                        </EditableCell>
                        {t.ds_location_url && (
                          <a
                            href={t.ds_location_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="no-underline"
                            title="Ver en Google Maps"
                            aria-label="Ver en Google Maps"
                          >
                            📍
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-4 text-sm text-gray-900">
                      {familyMembers.length > 1 ? (
                        <EditableCell label="Cambiar personas" {...cell(t, 'users')}>
                          {people}
                        </EditableCell>
                      ) : (
                        people || '-'
                      )}
                    </td>
                    <td data-tour={index === 0 ? 'cambiar-importe' : undefined} className="whitespace-nowrap py-2 px-4 text-sm text-right font-semibold text-gray-900">
                      {isEditing('amount') ? (
                        <InlineTextEditor
                          label="Importe"
                          numeric
                          initialValue={(t.ft_amount || 0).toFixed(2).replace('.', ',')}
                          saving={isSaving}
                          error={editorError}
                          onCommit={(value) => {
                            const amount = parseAmountInput(value)
                            if (amount === null) setEditorError('Escribe un importe mayor que 0, por ejemplo 12,50')
                            else if (amount === t.ft_amount) close()
                            else save(t, { field: 'amount', amount })
                          }}
                          onCancel={close}
                        />
                      ) : (
                        <EditableCell label="Cambiar importe" align="right" {...cell(t, 'amount')}>
                          {formatCurrency(t.ft_amount || 0)}
                        </EditableCell>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-2 px-4 text-sm text-right font-semibold text-gray-700">
                      {formatCurrency(t.ft_amount_user || 0)}
                    </td>
                    <td className="py-2 px-4 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={() => onEdit(t)} className="text-gray-600 hover:text-gray-900 transition-colors" title="Editar">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                          </svg>
                        </button>
                        <button onClick={() => onDelete(t.id_transaction)} className="text-red-500 hover:text-red-700 transition-colors" title="Borrar">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {editing && popover && editorProps && (
        <CellPopover
          key={`${editing.rowKey}:${editing.field}`}
          title={popover.title}
          height={popover.height}
          anchor={editing.anchor}
          busy={isSaving}
          onClose={close}
        >
          {editing.field === 'date' && <DateEditor {...editorProps} />}
          {(editing.field === 'category' || editing.field === 'subcategory') && (
            <ClassificationEditor {...editorProps} idFamily={idFamily} categories={categories} focus={editing.field} />
          )}
          {editing.field === 'tag' && <TagEditor {...editorProps} idFamily={idFamily} tags={tags} setTags={setTags} />}
          {editing.field === 'place' && <PlaceEditor {...editorProps} idFamily={idFamily} />}
          {editing.field === 'users' && <UsersEditor {...editorProps} familyMembers={familyMembers} />}
        </CellPopover>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center">
        {savedNotice && <span className="rounded-full bg-gray-900 px-4 py-2 text-sm font-medium text-white shadow-lg">✓ Guardado</span>}
      </div>
    </>
  )
}
