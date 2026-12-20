import { randomBytes } from 'crypto'
import type { AdminClient } from '@/lib/push'
import { nowInMadrid } from '@/lib/push-alerts'
import { computeMonthBudget, type BudgetVersion, type ExpenseShare } from '@/lib/month-budget'

/** Clave personal del widget (solo lectura): se enseña una sola vez y en la base de datos solo queda su hash. */
export function generateWidgetToken(): string {
  return `mbw_${randomBytes(24).toString('hex')}`
}

export type WidgetStatus = 'ok' | 'ahead' | 'over'

export type WidgetSummary = {
  month: string
  monthName: string
  day: number
  daysInMonth: number
  budget: number
  spent: number
  left: number
  /** Gasto que "tocaría" a día de hoy si se gastara el presupuesto de forma uniforme */
  pace: number
  status: WidgetStatus
  partidas: Array<{ name: string; periodicity: string; budget: number; spent: number }>
  updatedAt: string
}

const round2 = (value: number) => Math.round(value * 100) / 100

function daysInMonthOf(month: string): number {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m, 0)).getUTCDate()
}

/** Resumen del mes actual (hora de Madrid) de una persona frente a su presupuesto mensual (sin partidas anuales). Solo lee. */
export async function loadWidgetSummary(admin: AdminClient, idFamily: string, idUser: string): Promise<WidgetSummary> {
  const { today } = nowInMadrid()
  const month = today.slice(0, 7)

  const [versionsResult, typesResult, defaultsResult] = await Promise.all([
    admin
      .from('pml_cfg_user_budget')
      .select('id_user, id_budget_type, dt_start_month, dt_end_month, ft_budget_amount, is_period_amount')
      .eq('id_family', idFamily)
      .eq('id_user', idUser)
      .eq('is_active', true),
    admin.from('pml_dim_budget_type').select('id_budget_type, ds_budget_type, ds_periodicity, id_order'),
    admin.from('pml_rel_subcategory_budget_type').select('id_subcategory, id_budget_type').eq('id_family', idFamily),
  ])
  const failed = versionsResult.error || typesResult.error || defaultsResult.error
  if (failed) throw new Error(failed.message)

  const types = typesResult.data || []
  const periodicity = new Map<string, string>(types.map((type) => [type.id_budget_type, type.ds_periodicity]))
  const defaults = new Map<string, string>((defaultsResult.data || []).map((row) => [row.id_subcategory, row.id_budget_type]))

  // Solo los gastos del mes en los que participa esta persona, con su parte
  const shares: ExpenseShare[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from('gnp_fct_transactions')
      .select('id_budget_type, id_subcategory, ds_month_declared, pml_dim_transaction_type(ds_type), pml_rel_transaction_user!inner(id_user, ft_amount_user)')
      .eq('id_family', idFamily)
      .eq('ds_month_declared', month)
      .eq('pml_rel_transaction_user.id_user', idUser)
      .order('id_transaction', { ascending: true })
      .range(from, from + 999)
    if (error) throw new Error(error.message)
    const rows = (data || []) as any[]
    rows.forEach((row) => {
      if (row.pml_dim_transaction_type?.ds_type !== 'Expense') return
      ;(row.pml_rel_transaction_user || []).forEach((rel: any) => {
        if (rel.id_user !== idUser) return
        shares.push({ month: row.ds_month_declared, idBudgetType: row.id_budget_type, idSubcategory: row.id_subcategory, amount: Number(rel.ft_amount_user) || 0 })
      })
    })
    if (rows.length < 1000) break
  }

  // El widget solo cuenta las partidas mensuales (Fijo, Necesario, Vida...): las anuales tienen su propio ritmo y no se miran mes a mes
  const monthlyVersions = ((versionsResult.data || []) as BudgetVersion[]).filter((version) => periodicity.get(version.id_budget_type) !== 'annual')
  const result = computeMonthBudget({ versions: monthlyVersions, periodicity, defaults, shares, idUser, month })
  const typeById = new Map(types.map((type) => [type.id_budget_type, type]))
  const day = Number(today.slice(8, 10))
  const daysInMonth = daysInMonthOf(month)
  const pace = result.budget * (day / daysInMonth)
  const status: WidgetStatus = result.budget > 0 && result.spent > result.budget ? 'over' : result.budget > 0 && result.spent > pace * 1.1 ? 'ahead' : 'ok'
  const [year, m] = month.split('-').map(Number)

  return {
    month,
    monthName: new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, m - 1, 1))),
    day,
    daysInMonth,
    budget: round2(result.budget),
    spent: round2(result.spent),
    left: round2(result.budget - result.spent),
    pace: round2(pace),
    status,
    partidas: result.partidas
      .map((row) => ({ row, type: typeById.get(row.idBudgetType) }))
      .sort((a, b) => (a.type?.id_order ?? 999) - (b.type?.id_order ?? 999))
      .map(({ row, type }) => ({
        name: type?.ds_budget_type || 'Partida',
        periodicity: type?.ds_periodicity || 'monthly',
        budget: round2(row.budget),
        spent: round2(row.spent),
      })),
    updatedAt: new Date().toISOString(),
  }
}
