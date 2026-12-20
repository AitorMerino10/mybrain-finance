/**
 * Cuentas del mes de una persona frente a su presupuesto: la misma regla que usan los avisos
 * ("Presupuesto mensual al 80 %") y el widget del iPhone, para que todos digan lo mismo.
 *
 * - Presupuesto del mes = suma de las partidas vigentes en equivalente mensual
 *   (las anuales se reparten entre los meses de su periodo, o entre 12).
 * - Gastado = lo que le toca a la persona (ft_amount_user) de los gastos de ese mes
 *   en esas partidas (la partida del movimiento o, si no tiene, la de su subcategoría).
 */

export type BudgetVersion = {
  id_user: string
  id_budget_type: string
  dt_start_month: string
  dt_end_month: string | null
  ft_budget_amount: number
  is_period_amount: boolean
}

export type ExpenseShare = {
  /** Mes declarado, AAAA-MM */
  month: string
  idBudgetType: string | null
  idSubcategory: string | null
  amount: number
}

export type PartidaMonth = { idBudgetType: string; budget: number; spent: number }

export type MonthBudget = { budget: number; spent: number; partidas: PartidaMonth[] }

function monthsBetween(startMonth: string, endMonthExclusive: string): number {
  const [y1, m1] = startMonth.split('-').map(Number)
  const [y2, m2] = endMonthExclusive.split('-').map(Number)
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1))
}

export function computeMonthBudget(params: {
  versions: BudgetVersion[]
  /** id_budget_type → 'monthly' | 'annual' */
  periodicity: Map<string, string>
  /** id_subcategory → id_budget_type por defecto */
  defaults: Map<string, string>
  /** Gastos de la persona (ya filtrados por persona) */
  shares: ExpenseShare[]
  idUser: string
  month: string
}): MonthBudget {
  const { versions, periodicity, defaults, shares, idUser, month } = params
  const inForce = versions.filter(
    (version) => version.id_user === idUser && version.dt_start_month.slice(0, 7) <= month && (!version.dt_end_month || version.dt_end_month.slice(0, 7) > month)
  )

  const byType = new Map<string, PartidaMonth>()
  inForce.forEach((version) => {
    const amount = Number(version.ft_budget_amount) || 0
    const annual = periodicity.get(version.id_budget_type) === 'annual'
    const months = !annual ? 1 : version.is_period_amount && version.dt_end_month ? monthsBetween(version.dt_start_month.slice(0, 7), version.dt_end_month.slice(0, 7)) : 12
    const row = byType.get(version.id_budget_type) || { idBudgetType: version.id_budget_type, budget: 0, spent: 0 }
    row.budget += amount / months
    byType.set(version.id_budget_type, row)
  })

  shares.forEach((share) => {
    if (share.month !== month) return
    const type = share.idBudgetType || (share.idSubcategory ? defaults.get(share.idSubcategory) : null)
    const row = type ? byType.get(type) : undefined
    if (row) row.spent += share.amount
  })

  const partidas = Array.from(byType.values())
  return {
    budget: partidas.reduce((sum, row) => sum + row.budget, 0),
    spent: partidas.reduce((sum, row) => sum + row.spent, 0),
    partidas,
  }
}
