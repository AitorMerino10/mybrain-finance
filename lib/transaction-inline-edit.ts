import type { Database } from '@/types/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { TransactionUpdate } from '@/types/transactions'
import { getBudgetTypes, getUserBudgetHistory } from '@/lib/budgets'
import { placeToTransactionFields, type PlaceValue } from '@/lib/places'
import { incomeHasNoDefaultBudget, usersHaveBudgets } from '@/lib/transaction-budget-rules'
import { invalidateTransactionsCache } from '@/lib/transactions-cache'
import { splitAmountForUsers, updateTransaction, type TransactionWithRelations } from '@/lib/transactions'

type Client = SupabaseClient<Database>

/** Cambio de una sola columna de la tabla de Detalle. Solo se escribe lo que cambia. */
export type InlineChange =
  | { field: 'comment'; comment: string | null }
  /** `month`: mes declarado, YYYY-MM */
  | { field: 'date'; date: string; month: string }
  | { field: 'amount'; amount: number }
  | {
      field: 'classification'
      idCategory: string
      idSubcategory: string | null
      idBudgetType: string | null
      idBudgetSubtype: string | null
    }
  | { field: 'tag'; idTag: string | null }
  | { field: 'place'; place: PlaceValue | null }
  | { field: 'users'; userIds: string[] }

/** Error que se puede enseñar tal cual a la persona. */
export class InlineEditError extends Error {}

/** Importe escrito a mano ("1.234,50", "12,5", "12.5") en euros con 2 decimales; null si no es válido o no es mayor que 0. */
export function parseAmountInput(value: string): number | null {
  const clean = value.replace(/[€\s]/g, '')
  let normalized: string
  if (clean.includes(',')) {
    // Con coma decimal, los puntos solo pueden ser separadores de miles
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(clean)) return null
    normalized = clean.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) {
    normalized = clean.replace(/\./g, '')
  } else if (/^\d+(\.\d{0,2})?$/.test(clean)) {
    normalized = clean
  } else {
    return null
  }
  const amount = Math.round((Number(normalized) + Number.EPSILON) * 100) / 100
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

/**
 * Reparte un importe nuevo entre las mismas personas. Si iban a partes iguales sigue a partes iguales;
 * si el reparto era desigual, se mantiene la proporción de cada una.
 */
export function resplitAmount(
  amount: number,
  current: Array<{ id_user: string; ft_amount_user: number }>
): Array<{ id_user: string; ft_amount_user: number }> {
  const values = current.map((row) => Number(row.ft_amount_user) || 0)
  const total = values.reduce((sum, value) => sum + value, 0)
  const isEven = Math.max(...values) - Math.min(...values) <= 0.011 * current.length
  if (isEven || total <= 0) {
    return splitAmountForUsers(
      amount,
      current.map((row) => row.id_user)
    ).map(({ id_user, ft_amount_user }) => ({ id_user, ft_amount_user }))
  }
  const totalCents = Math.round(amount * 100)
  const cents = values.map((value) => Math.floor((totalCents * value) / total))
  // Los céntimos que sobran del redondeo van a quien más paga
  cents[values.indexOf(Math.max(...values))] += totalCents - cents.reduce((sum, value) => sum + value, 0)
  return current.map((row, index) => ({ id_user: row.id_user, ft_amount_user: cents[index] / 100 }))
}

/** Lee la transacción tal y como ha quedado en la base de datos, con el mismo formato que usa Analítica. */
async function readTransaction(supabase: Client, idTransaction: string): Promise<TransactionWithRelations> {
  const { data, error } = await supabase
    .from('gnp_fct_transactions')
    .select(
      `*,
      pml_dim_category(id_category, ds_category),
      pml_dim_subcategory(id_subcategory, ds_subcategory),
      pml_dim_transaction_type(id_type, ds_type),
      pml_rel_transaction_user(id_user, ft_amount_user, pml_dim_user(id_user, ds_user)),
      pml_rel_transaction_tag(id_tag, pml_dim_tag(id_tag, ds_tag))`
    )
    .eq('id_transaction', idTransaction)
    .single()
  if (error) throw error

  const {
    pml_dim_category: category,
    pml_dim_subcategory: subcategory,
    pml_dim_transaction_type: type,
    pml_rel_transaction_user: users,
    pml_rel_transaction_tag: tags,
    ...transaction
  } = data as any
  return {
    ...transaction,
    category: category ?? null,
    subcategory: subcategory ?? null,
    transactionType: type?.ds_type ?? null,
    tag: tags?.[0]?.pml_dim_tag ?? null,
    users: (users || []).map((row: any) => ({
      id_user: row.id_user,
      ds_user: row.pml_dim_user?.ds_user ?? null,
      ft_amount_user: row.ft_amount_user,
    })),
  }
}

/**
 * Cambia el reparto por personas (y, si se indica, el importe) sin dejar nunca la transacción a medias:
 * primero se crean las filas nuevas, luego se cambia el importe y al final se borran las antiguas.
 * Si algo falla, se deshace lo hecho.
 */
async function replaceUsers(
  supabase: Client,
  idTransaction: string,
  next: Array<{ id_user: string; ft_amount_user: number }>,
  oldRowIds: string[],
  amount?: { previous: number; next: number }
): Promise<void> {
  const { data: inserted, error: insertError } = await supabase
    .from('pml_rel_transaction_user')
    .insert(next.map((row) => ({ ...row, id_transaction: idTransaction })))
    .select('id_rel_transaction_user')
  if (insertError) throw insertError
  const newRowIds = (inserted || []).map((row) => row.id_rel_transaction_user)

  let amountChanged = false
  try {
    if (amount) {
      await updateTransaction(supabase, idTransaction, { ft_amount: amount.next })
      amountChanged = true
    }
    if (oldRowIds.length > 0) {
      const { error } = await supabase.from('pml_rel_transaction_user').delete().in('id_rel_transaction_user', oldRowIds)
      if (error) throw error
    }
  } catch (err) {
    if (amount && amountChanged) {
      await updateTransaction(supabase, idTransaction, { ft_amount: amount.previous }).catch(() => undefined)
    }
    await supabase.from('pml_rel_transaction_user').delete().in('id_rel_transaction_user', newRowIds)
    throw err
  }
}

async function readUserRows(supabase: Client, idTransaction: string) {
  const { data, error } = await supabase
    .from('pml_rel_transaction_user')
    .select('id_rel_transaction_user, id_user, ft_amount_user')
    .eq('id_transaction', idTransaction)
  if (error) throw error
  return data || []
}

/** Cambia la tag: primero se añade la nueva y luego se quita la anterior, para no perderla si algo falla. */
async function replaceTag(supabase: Client, idTransaction: string, idTag: string | null): Promise<void> {
  const { data: current, error: readError } = await supabase
    .from('pml_rel_transaction_tag')
    .select('id_rel_transaction_tag, id_tag')
    .eq('id_transaction', idTransaction)
  if (readError) throw readError

  const alreadySet = (current || []).find((row) => row.id_tag === idTag)
  let insertedId: string | null = null
  if (idTag && !alreadySet) {
    const { data, error } = await supabase
      .from('pml_rel_transaction_tag')
      .insert({ id_transaction: idTransaction, id_tag: idTag })
      .select('id_rel_transaction_tag')
      .single()
    if (error) throw error
    insertedId = data.id_rel_transaction_tag
  }

  const oldIds = (current || [])
    .filter((row) => !idTag || row.id_rel_transaction_tag !== alreadySet?.id_rel_transaction_tag)
    .map((row) => row.id_rel_transaction_tag)
  if (oldIds.length === 0) return
  const { error } = await supabase.from('pml_rel_transaction_tag').delete().in('id_rel_transaction_tag', oldIds)
  if (error) {
    if (insertedId) await supabase.from('pml_rel_transaction_tag').delete().eq('id_rel_transaction_tag', insertedId)
    throw error
  }
}

/** Mismas reglas que el formulario de edición para los ingresos: el reparto entre partidas tiene que seguir cuadrando. */
async function checkIncome(
  supabase: Client,
  idFamily: string,
  current: TransactionWithRelations,
  next: { amount?: number; month?: string; userIds?: string[] }
): Promise<void> {
  if (current.transactionType !== 'Income') return
  const { data, error } = await supabase
    .from('gnp_fct_income_allocation')
    .select('ft_amount')
    .eq('id_transaction', current.id_transaction)
  if (error) throw error

  const amount = next.amount ?? current.ft_amount
  if (data && data.length > 0) {
    const assigned = data.reduce((sum, row) => sum + Number(row.ft_amount), 0)
    if (assigned > amount + 0.009) {
      throw new InlineEditError(
        'Este ingreso tiene repartido entre partidas más que ese importe. Ábrelo con el lápiz para ajustar también el reparto.'
      )
    }
    return
  }
  if (next.month === undefined && next.userIds === undefined) return
  const userIds = next.userIds ?? (current.users || []).map((user) => user.id_user)
  const [budgetTypes, versions] = await Promise.all([
    getBudgetTypes(supabase, idFamily),
    getUserBudgetHistory(supabase, idFamily),
  ])
  const month = next.month ?? current.ds_month_declared
  if (usersHaveBudgets(versions, userIds) && incomeHasNoDefaultBudget({ amount, userIds, month, versions, budgetTypes })) {
    throw new InlineEditError(
      'Ese mes no hay presupuesto vigente para este ingreso. Ábrelo con el lápiz para repartirlo entre partidas o marcarlo como ahorro.'
    )
  }
}

/**
 * Guarda el cambio de una columna. Devuelve la transacción releída de la base de datos,
 * o `null` si el cambio se ha guardado pero no se ha podido releer (entonces hay que recargar la lista).
 */
export async function saveInlineChange(
  supabase: Client,
  params: { idFamily: string; idTransaction: string; change: InlineChange }
): Promise<TransactionWithRelations | null> {
  const { idFamily, idTransaction, change } = params
  try {
    switch (change.field) {
      case 'comment':
        await updateTransaction(supabase, idTransaction, { ds_comments: change.comment?.trim() || null })
        break
      case 'date': {
        const current = await readTransaction(supabase, idTransaction)
        if (change.month !== current.ds_month_declared) {
          await checkIncome(supabase, idFamily, current, { month: change.month })
        }
        await updateTransaction(supabase, idTransaction, { dt_date: change.date, ds_month_declared: change.month })
        break
      }
      case 'amount': {
        // Se parte de lo que hay ahora en la base de datos, no de lo que enseña la tabla
        const [current, rows] = await Promise.all([
          readTransaction(supabase, idTransaction),
          readUserRows(supabase, idTransaction),
        ])
        await checkIncome(supabase, idFamily, current, { amount: change.amount })
        const people = rows.filter((row): row is typeof row & { id_user: string } => row.id_user !== null)
        if (people.length === 0) {
          await updateTransaction(supabase, idTransaction, { ft_amount: change.amount })
        } else {
          await replaceUsers(
            supabase,
            idTransaction,
            resplitAmount(change.amount, people),
            rows.map((row) => row.id_rel_transaction_user),
            { previous: current.ft_amount, next: change.amount }
          )
        }
        break
      }
      case 'classification': {
        const update: TransactionUpdate = {
          id_category: change.idCategory,
          id_subcategory: change.idSubcategory,
          id_budget_type: change.idBudgetType,
          id_budget_subtype: change.idBudgetSubtype,
        }
        await updateTransaction(supabase, idTransaction, update)
        break
      }
      case 'tag':
        await replaceTag(supabase, idTransaction, change.idTag)
        break
      case 'place':
        await updateTransaction(supabase, idTransaction, placeToTransactionFields(change.place))
        break
      case 'users': {
        if (change.userIds.length === 0) throw new InlineEditError('Tiene que haber al menos una persona.')
        const [current, rows] = await Promise.all([
          readTransaction(supabase, idTransaction),
          readUserRows(supabase, idTransaction),
        ])
        const same =
          rows.length === change.userIds.length && rows.every((row) => row.id_user && change.userIds.includes(row.id_user))
        if (same) break
        await checkIncome(supabase, idFamily, current, { userIds: change.userIds })
        await replaceUsers(
          supabase,
          idTransaction,
          splitAmountForUsers(current.ft_amount, change.userIds).map(({ id_user, ft_amount_user }) => ({ id_user, ft_amount_user })),
          rows.map((row) => row.id_rel_transaction_user)
        )
        break
      }
    }
  } finally {
    // También al terminar: otra pantalla pudo pedir la lista mientras se guardaba
    invalidateTransactionsCache()
  }

  try {
    return await readTransaction(supabase, idTransaction)
  } catch (err) {
    console.error('Cambio guardado, pero no se pudo releer la transacción:', err)
    return null
  }
}
