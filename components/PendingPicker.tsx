'use client'

import { formatCurrency } from '@/lib/format'
import { pendingMatches } from '@/lib/duplicates'
import type { PendingTransaction } from '@/lib/pending'

interface PendingPickerProps {
  items: PendingTransaction[]
  /** Precreado que se está completando ahora mismo en el formulario */
  activeId?: string | null
  amount: number
  /** null: aún no se ha elegido la fecha */
  date: string | null
  disabled?: boolean
  onUse: (item: PendingTransaction) => void
  /** Deja de completar el precreado y vuelve a un gasto nuevo */
  onClear: () => void
}

export function shortDay(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Gastos precreados (pagos con el móvil y recurrentes) a la vista mientras se crea una transacción. */
export default function PendingPicker({ items, activeId, amount, date, disabled, onUse, onClear }: PendingPickerProps) {
  if (items.length === 0) return null

  const matches = (item: PendingTransaction) => !activeId && pendingMatches(item, amount, date)
  // El que coincide con lo que estás escribiendo sube arriba; el resto, del más reciente al más antiguo
  const sorted = [...items].sort(
    (a, b) => Number(matches(b)) - Number(matches(a)) || b.dt_date.localeCompare(a.dt_date) || b.dt_created.localeCompare(a.dt_created)
  )

  return (
    <section aria-label="Gastos precreados" className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
      <h3 className="text-sm font-semibold text-amber-900">📲 Ya precreados ({items.length})</h3>
      <p className="mb-2 mt-0.5 text-xs text-amber-900/80">
        Si el gasto está aquí, tócalo para completarlo en vez de crearlo otra vez.
      </p>
      <ul className="max-h-64 divide-y divide-amber-100 overflow-y-auto rounded-lg bg-white">
        {sorted.map((item) => {
          const active = item.id_pending_transaction === activeId
          const match = matches(item)
          return (
            <li key={item.id_pending_transaction}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => (active ? onClear() : onUse(item))}
                disabled={disabled}
                className={`flex min-h-[44px] w-full items-center gap-3 px-3 py-2 text-left disabled:opacity-50 ${
                  active ? 'bg-indigo-50' : match ? 'bg-amber-100' : 'hover:bg-gray-50'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-gray-900">
                    {item.id_recurring_expense ? '🔁 ' : ''}
                    {item.ds_merchant || 'Gasto sin nombre'}
                  </span>
                  <span className="block truncate text-xs text-gray-600">
                    {match ? 'Mismo importe · ' : ''}
                    {shortDay(item.dt_date)}
                    {item.ds_card ? ` · ${item.ds_card}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-900">{formatCurrency(item.ft_amount)}</span>
                <span className="w-12 shrink-0 text-right text-xs font-semibold text-indigo-700">{active ? 'Quitar' : 'Usar'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
