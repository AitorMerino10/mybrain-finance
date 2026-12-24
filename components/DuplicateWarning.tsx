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
export function DuplicateList({ duplicates, pendingMatches, familyMembers }: DuplicateListProps) {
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

interface DuplicateDialogProps extends DuplicateListProps {
  onCreateAnyway: () => void
  onReview: () => void
  onUsePending?: (item: PendingTransaction) => void
  /** Solo al completar un precreado: el gasto ya existía, así que sobra el precreado */
  onDiscardPending?: () => void
}

/** Última comprobación al guardar: nada se crea hasta que la persona decide. */
export function DuplicateDialog({ onCreateAnyway, onReview, onUsePending, onDiscardPending, ...list }: DuplicateDialogProps) {
  const pendingToUse = list.duplicates.length === 0 && list.pendingMatches.length === 1 ? list.pendingMatches[0] : null
  const secondary = 'min-h-[44px] w-full rounded-full px-5 py-2.5 text-sm font-semibold'
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div role="alertdialog" aria-modal="true" aria-labelledby="duplicate-title" className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-amber-50 p-5 shadow-xl">
        <h3 id="duplicate-title" className="text-lg font-bold text-gray-900">Puede que ya exista</h3>
        <p className="mb-3 mt-1 text-sm text-gray-700">Hay movimientos con el mismo importe en fechas cercanas. Aún no se ha guardado nada.</p>
        <DuplicateList {...list} />
        <div className="mt-4 space-y-2">
          {pendingToUse && onUsePending && (
            <button type="button" onClick={() => onUsePending(pendingToUse)} className={`${secondary} bg-indigo-600 text-white hover:bg-indigo-700`}>
              Usar el precreado
            </button>
          )}
          {onDiscardPending && list.duplicates.length > 0 && (
            <button type="button" onClick={onDiscardPending} className={`${secondary} bg-indigo-600 text-white hover:bg-indigo-700`}>
              Ya estaba: borrar el precreado
            </button>
          )}
          <button type="button" onClick={onReview} autoFocus className={`${secondary} bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50`}>
            Volver y revisar
          </button>
          <button type="button" onClick={onCreateAnyway} className={`${secondary} text-amber-900 hover:bg-amber-100`}>
            No es el mismo, crear igualmente
          </button>
        </div>
      </div>
    </div>
  )
}
