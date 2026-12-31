'use client'

import { useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import TransactionForm from '@/components/TransactionForm'
import { euros, plain, shiftDate, shortDate } from '@/lib/gastro/calc'
import { findExpenses, getExpense } from '@/lib/gastro/data'
import type { LinkDraft } from '@/lib/gastro/mutations'
import type { GastroExpense, GastroLink } from '@/lib/gastro/types'
import type { PlaceValue } from '@/lib/places'
import { supabase } from '@/lib/supabase'
import { Icon, Sheet, inputClass, softButton } from './ui'

const db = supabase as unknown as SupabaseClient

export type ExpenseDraft = LinkDraft & { expense: GastroExpense }
export const toDrafts = (links: GastroLink[]): ExpenseDraft[] =>
  links.map((link) => ({ linkId: link.id, transactionId: link.expense.id, isFull: link.isFull, expense: link.expense }))

/** Gastos de Finance relacionados con una entrada o una compra: elegir uno que ya existe o crearlo. */
export function ExpensesField({
  value,
  onChange,
  date,
  defaultFull,
  fullLabel,
  suggestion,
  place,
  familyId,
  userId,
}: {
  value: ExpenseDraft[]
  onChange: (value: ExpenseDraft[]) => void
  date: string
  defaultFull: boolean
  fullLabel: string
  /** Nombre de la ficha: los gastos que lo llevan salen primero, y es el comentario del gasto nuevo */
  suggestion: string
  place?: PlaceValue | null
  familyId: string
  userId: string
}) {
  const [picking, setPicking] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(false)

  const add = (expense: GastroExpense) => {
    if (!value.some((draft) => draft.transactionId === expense.id))
      onChange([...value, { linkId: null, transactionId: expense.id, isFull: defaultFull, expense }])
  }

  return (
    <div className="flex flex-col gap-3">
      {value.map((draft) => (
        <div key={draft.transactionId} className="rounded-lg border border-[#E5DAC5] bg-white px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <ExpenseLine expense={draft.expense} />
            <button
              type="button"
              aria-label={`Quitar la relación con ${draft.expense.label}`}
              onClick={() => onChange(value.filter((other) => other !== draft))}
              className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[#F6EFDF]"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[15px]">
            <input
              type="checkbox"
              checked={draft.isFull}
              onChange={(event) => onChange(value.map((other) => (other === draft ? { ...draft, isFull: event.target.checked } : other)))}
              className="h-5 w-5 shrink-0 accent-[#5C6630]"
            />
            {fullLabel}
          </label>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={softButton} onClick={() => setPicking(true)}>
          <Icon name="receipt" className="h-5 w-5 text-[#5C6630]" />
          Elegir un gasto
        </button>
        <button type="button" className={softButton} onClick={() => setCreating(true)}>
          <Icon name="plus" className="h-5 w-5 text-[#5C6630]" />
          Crear gasto
        </button>
      </div>
      {error && <p role="alert" className="text-[14px] text-[#7A2412]">El gasto se ha creado en Finance, pero no se ha podido traer aquí. Búscalo en «Elegir un gasto».</p>}

      {picking && (
        <ExpensePicker
          date={date}
          suggestion={suggestion}
          familyId={familyId}
          excluded={value.map((draft) => draft.transactionId)}
          onClose={() => setPicking(false)}
          onPick={(expense) => {
            add(expense)
            setPicking(false)
          }}
        />
      )}
      <Sheet open={creating} onClose={() => setCreating(false)} title="Nuevo gasto en Finance" wide>
        <TransactionForm
          transactionType="Expense"
          idFamily={familyId}
          idUser={userId}
          initialValues={{ amount: 0, date, comments: suggestion, place: place ?? null }}
          gastroLink={false}
          onCreated={async (id) => {
            try {
              setError(false)
              add(await getExpense(db, id))
            } catch {
              setError(true)
            }
            setCreating(false)
          }}
          onCancel={() => setCreating(false)}
        />
      </Sheet>
    </div>
  )
}

function ExpenseLine({ expense }: { expense: GastroExpense }) {
  return (
    <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-medium">{expense.label}</span>
        <span className="block truncate text-[14px] text-[#6E5D52]">
          {shortDate(expense.date)}
          {expense.detail && expense.detail !== expense.label ? ` · ${expense.detail}` : ''}
        </span>
      </span>
      <span className="shrink-0 text-[16px] font-semibold tabular-nums">{euros(expense.amount)}</span>
    </span>
  )
}

function ExpensePicker({
  date,
  suggestion,
  familyId,
  excluded,
  onClose,
  onPick,
}: {
  date: string
  suggestion: string
  familyId: string
  excluded: string[]
  onClose: () => void
  onPick: (expense: GastroExpense) => void
}) {
  const [expenses, setExpenses] = useState<GastroExpense[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [wide, setWide] = useState(false)

  useEffect(() => {
    let cancelled = false
    setExpenses(null)
    setFailed(false)
    const days = wide ? 365 : 15
    findExpenses(db, familyId, shiftDate(date, -days), shiftDate(date, days))
      .then((rows) => !cancelled && setExpenses(rows))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [date, familyId, wide])

  const shown = useMemo(() => {
    const q = plain(query)
    const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000
    const name = plain(suggestion)
    // Primero los que se llaman igual que la ficha; después, los de fecha más cercana
    const score = (expense: GastroExpense) => (name && (plain(expense.label).includes(name) || name.includes(plain(expense.label))) ? 0 : 1)
    return (expenses ?? [])
      .filter((expense) => !excluded.includes(expense.id))
      .filter((expense) => !q || plain(`${expense.label} ${expense.detail} ${String(expense.amount).replace('.', ',')} ${expense.amount}`).includes(q))
      .sort((a, b) => score(a) - score(b) || Math.abs(day(a.date) - day(date)) - Math.abs(day(b.date) - day(date)))
      .slice(0, 80)
  }, [expenses, excluded, query, suggestion, date])

  return (
    <Sheet open onClose={onClose} title="Elegir un gasto">
      <div className="flex flex-col gap-3">
        <input className={inputClass} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca por sitio, comentario o importe" aria-label="Buscar gasto" />
        <p className="text-[14px] text-[#6E5D52]">{wide ? 'Gastos de un año antes y después.' : `Gastos de alrededor del ${shortDate(date)}.`}</p>
        {failed && <p role="alert" className="text-[15px] text-[#7A2412]">No se han podido leer los gastos. Cierra y prueba otra vez.</p>}
        {!expenses && !failed && <p className="py-6 text-center text-[15px] text-[#6E5D52]">Buscando…</p>}
        {expenses && shown.length === 0 && <p className="py-4 text-[15px]">No hay ningún gasto que coincida.</p>}
        <ul className="flex flex-col divide-y divide-[#E5DAC5]">
          {shown.map((expense) => (
            <li key={expense.id}>
              <button type="button" onClick={() => onPick(expense)} className="flex min-h-[60px] w-full items-center py-2 text-left hover:bg-[#F6EFDF]">
                <ExpenseLine expense={expense} />
              </button>
            </li>
          ))}
        </ul>
        {expenses && !wide && (
          <button type="button" className={softButton} onClick={() => setWide(true)}>
            Buscar en más fechas
          </button>
        )}
      </div>
    </Sheet>
  )
}
