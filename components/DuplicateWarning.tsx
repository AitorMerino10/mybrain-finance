'use client'

import { formatCurrency } from '@/lib/format'
import type { PossibleDuplicate } from '@/lib/duplicates'
import type { FamilyMember } from '@/lib/family'
import type { PendingTransaction } from '@/lib/pending'
import { shortDay } from './PendingPicker'

interface DuplicateListProps {
  duplicates: PossibleDuplicate[]
  pendingMatches: PendingTransaction[]
  familyMembers: FamilyMember[]
}

/** Lista de lo que ya existe y se parece a lo que se está creando. */
function DuplicateList({ duplicates, pendingMatches, familyMembers }: DuplicateListProps) {
  const people = (ids: string[]) =>
    ids
      .map((id) => familyMembers.find((member) => member.id_user === id))
      .map((member) => member?.ds_user?.split(' ')[0] || member?.ds_email?.split('@')[0])
      .filter(Boolean)
      .join(' y ')

  return (
    <ul className="space-y-1.5">
      {duplicates.map((item) => {
        const details = [
          [item.category, item.subcategory].filter(Boolean).join(' › '),
          item.place,
          familyMembers.length > 1 ? people(item.userIds) : '',
        ].filter(Boolean)
        return (
          <li key={item.id} className="rounded-lg bg-white px-3 py-2 text-sm text-gray-900">
            <span className="font-semibold">{formatCurrency(item.amount)}</span> · {shortDay(item.date)}
            {item.comments ? ` · ${item.comments}` : ''}
            {details.length > 0 && <span className="block text-xs text-gray-600">{details.join(' · ')}</span>}
          </li>
        )
      })}
      {pendingMatches.map((item) => (
        <li key={item.id_pending_transaction} className="rounded-lg bg-white px-3 py-2 text-sm text-gray-900">
          <span className="font-semibold">{formatCurrency(item.ft_amount)}</span> · {shortDay(item.dt_date)}
          {item.ds_merchant ? ` · ${item.ds_merchant}` : ''}
          <span className="block text-xs text-gray-600">Precreado, sin completar</span>
        </li>
      ))}
    </ul>
  )
}

interface DuplicateActionsProps extends DuplicateListProps {
  disabled?: boolean
  onUsePending?: (item: PendingTransaction) => void
  /** Solo al completar un precreado: el gasto ya existía, así que sobra el precreado */
  onDiscardPending?: () => void
}

const buttonClass = 'min-h-[44px] w-full rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50'

/** Atajo para resolver el duplicado sin crear nada (si lo hay). */
function ResolveButton({ duplicates, pendingMatches, disabled, onUsePending, onDiscardPending }: DuplicateActionsProps) {
  const className = `${buttonClass} bg-indigo-600 text-white hover:bg-indigo-700`
  if (onUsePending && duplicates.length === 0 && pendingMatches.length === 1) {
    return (
      <button type="button" disabled={disabled} onClick={() => onUsePending(pendingMatches[0])} className={className}>
        Usar el precreado
      </button>
    )
  }
  if (onDiscardPending && duplicates.length > 0) {
    return (
      <button type="button" disabled={disabled} onClick={onDiscardPending} className={className}>
        Ya estaba: borrar el precreado
      </button>
    )
  }
  return null
}

/** Aviso dentro del formulario, justo encima de los botones de guardar. */
export function DuplicateNotice(props: DuplicateActionsProps) {
  return (
    <section role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5">
      <h3 className="text-lg font-bold text-gray-900">Puede que ya exista</h3>
      <p className="mb-3 mt-1 text-sm text-gray-700">Hay movimientos con el mismo importe en fechas cercanas. Revísalos antes de guardar.</p>
      <DuplicateList duplicates={props.duplicates} pendingMatches={props.pendingMatches} familyMembers={props.familyMembers} />
      <div className="mt-3 empty:hidden sm:max-w-xs">
        <ResolveButton {...props} />
      </div>
    </section>
  )
}

interface DuplicateDialogProps extends DuplicateActionsProps {
  onCreateAnyway: () => void
  onReview: () => void
}

/** Última comprobación al guardar: nada se crea hasta que la persona decide. */
export function DuplicateDialog({ onCreateAnyway, onReview, ...props }: DuplicateDialogProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div role="alertdialog" aria-modal="true" aria-labelledby="duplicate-title" className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-amber-50 p-5 shadow-xl">
        <h3 id="duplicate-title" className="text-lg font-bold text-gray-900">Puede que ya exista</h3>
        <p className="mb-3 mt-1 text-sm text-gray-700">Hay movimientos con el mismo importe en fechas cercanas. Aún no se ha guardado nada.</p>
        <DuplicateList duplicates={props.duplicates} pendingMatches={props.pendingMatches} familyMembers={props.familyMembers} />
        <div className="mt-4 space-y-2">
          <ResolveButton {...props} />
          <button type="button" onClick={onReview} autoFocus className={`${buttonClass} bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50`}>
            Volver y revisar
          </button>
          <button type="button" onClick={onCreateAnyway} className={`${buttonClass} text-amber-900 hover:bg-amber-100`}>
            No es el mismo, crear igualmente
          </button>
        </div>
      </div>
    </div>
  )
}
