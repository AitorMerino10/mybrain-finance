import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { PendingTransaction } from '@/lib/pending'

/** Días de margen, antes y después: el banco suele apuntar el cargo uno o varios días más tarde que el pago. */
export const DUPLICATE_WINDOW_DAYS = 3

/** Mientras no se elige la fecha, basta el importe: se mira lo de las últimas semanas, que es lo que se tarda en apuntar los gastos. */
export const RECENT_DAYS = 21

export interface PossibleDuplicate {
  id: string
  date: string
  amount: number
  category: string | null
  subcategory: string | null
  comments: string | null
  place: string | null
  userIds: string[]
}

function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000)
}

export function shiftDate(date: string, days: number): string {
  return new Date((dayNumber(date) + days) * 86_400_000).toISOString().slice(0, 10)
}

export function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(dayNumber(date))
}

function daysApart(a: string, b: string): number {
  return Math.abs(dayNumber(a) - dayNumber(b))
}

const cents = (amount: number) => Math.round(Number(amount) * 100)

/**
 * Transacciones ya creadas en la familia con el mismo tipo e importe (la más próxima en fecha primero).
 * Con `dateChosen`, solo a ±3 días de `date`; sin ella, `date` es hoy por defecto y se busca en las últimas semanas.
 */
export async function findPossibleDuplicates(
  supabase: SupabaseClient<Database>,
  params: { idFamily: string; idType: string; amount: number; date: string; dateChosen: boolean }
): Promise<PossibleDuplicate[]> {
  const { idFamily, idType, amount, date, dateChosen } = params
  if (!idType || cents(amount) <= 0 || !isValidDate(date)) return []

  const { data, error } = await supabase
    .from('gnp_fct_transactions')
    .select('id_transaction, dt_date, ft_amount, id_category, id_subcategory, ds_comments, ds_place_name')
    .eq('id_family', idFamily)
    .eq('id_type', idType)
    .eq('ft_amount', cents(amount) / 100)
    .gte('dt_date', shiftDate(date, -(dateChosen ? DUPLICATE_WINDOW_DAYS : RECENT_DAYS)))
    .lte('dt_date', shiftDate(date, DUPLICATE_WINDOW_DAYS))
    .order('dt_date', { ascending: false })
    .limit(10)
  if (error) throw error
  if (!data || data.length === 0) return []

  // Nombres y personas: solo ayudan a reconocer el gasto; si fallan, se avisa igualmente
  const categoryIds = Array.from(new Set(data.map((row) => row.id_category).filter((id): id is string => Boolean(id))))
  const subcategoryIds = Array.from(new Set(data.map((row) => row.id_subcategory).filter((id): id is string => Boolean(id))))
  const [categories, subcategories, users] = await Promise.all([
    supabase.from('pml_dim_category').select('id_category, ds_category').in('id_category', categoryIds),
    supabase.from('pml_dim_subcategory').select('id_subcategory, ds_subcategory').in('id_subcategory', subcategoryIds),
    supabase.from('pml_rel_transaction_user').select('id_transaction, id_user').in('id_transaction', data.map((row) => row.id_transaction)),
  ])

  return data
    .map((row) => ({
      id: row.id_transaction,
      date: row.dt_date,
      amount: Number(row.ft_amount),
      category: categories.data?.find((item) => item.id_category === row.id_category)?.ds_category ?? null,
      subcategory: subcategories.data?.find((item) => item.id_subcategory === row.id_subcategory)?.ds_subcategory ?? null,
      comments: row.ds_comments,
      place: row.ds_place_name,
      userIds: (users.data || []).filter((item) => item.id_transaction === row.id_transaction).map((item) => item.id_user).filter((id): id is string => Boolean(id)),
    }))
    .sort((a, b) => daysApart(a.date, date) - daysApart(b.date, date))
}

/** ¿Este precreado puede ser el mismo gasto que se está metiendo a mano? Sin fecha elegida (null) basta el importe. */
export function pendingMatches(item: PendingTransaction, amount: number, date: string | null): boolean {
  return (
    cents(amount) > 0 &&
    cents(item.ft_amount) === cents(amount) &&
    (date === null || (isValidDate(date) && daysApart(item.dt_date, date) <= DUPLICATE_WINDOW_DAYS))
  )
}
