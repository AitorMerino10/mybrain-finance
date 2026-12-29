'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { formatMoney } from '@/lib/budget-calculator'
import { Footer, type StepProps } from './guide-ui'

/**
 * Con un solo gasto, los dashboards de verdad salen vacíos: se enseña un ejemplo de seis meses, marcado como tal,
 * y desde aquí se abren los suyos.
 */
const EXAMPLE: Array<{ name: string; emoji: string; partida: string; color: string; months: number[] }> = [
  { name: 'Facturas casa', emoji: '🧾', partida: 'Fijo', color: '#0d9488', months: [745, 738, 752, 760, 749, 771] },
  { name: 'Gastos casa', emoji: '🏠', partida: 'Necesario', color: '#6F8BE8', months: [312, 298, 345, 301, 330, 362] },
  { name: 'Ocio', emoji: '🍽️', partida: 'Vida', color: '#EBA23F', months: [210, 265, 188, 240, 231, 295] },
  { name: 'Vehículos', emoji: '🚗', partida: 'Necesario', color: '#8B7BD8', months: [115, 98, 310, 102, 120, 108] },
  { name: 'Personal', emoji: '👤', partida: 'Vida', color: '#E58FB1', months: [60, 124, 45, 90, 72, 138] },
  { name: 'Viaje', emoji: '✈️', partida: 'Viajes', color: '#4FB3D9', months: [0, 420, 0, 0, 185, 0] },
]
const INCOME = [2100, 2100, 2100, 2100, 2150, 2150]
const BUDGETS = [
  { name: 'Fijo', emoji: '📌', amount: 780 },
  { name: 'Necesario', emoji: '🛒', amount: 450 },
  { name: 'Vida', emoji: '🎉', amount: 350 },
]
const TRIP = [
  ['Vuelos', 240],
  ['Alojamiento', 185],
  ['Actividades', 180],
] as const

const spentIn = (index: number) => EXAMPLE.reduce((sum, item) => sum + item.months[index], 0)
const card = 'rounded-2xl border border-gray-100 bg-white p-4 shadow-sm'

/** Seis meses inventados, para ver cómo queda */
export function AnalyticsExample() {
  const [selected, setSelected] = useState(5)
  const now = new Date()
  const data = INCOME.map((income, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return { index, month: date.toLocaleDateString('es-ES', { month: 'short' }), long: date.toLocaleDateString('es-ES', { month: 'long' }), income, spent: spentIn(index) }
  })
  const month = data[selected]
  const rows = EXAMPLE.filter((item) => item.months[selected] > 0).sort((a, b) => b.months[selected] - a.months[selected])
  const max = Math.max(...rows.map((item) => item.months[selected]))

  return (
      <div className="-mx-4 space-y-3 bg-gray-50 px-4 py-4 lg:mx-0 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0 lg:rounded-3xl lg:p-6">
        <p className="inline-block justify-self-start rounded-full bg-amber-100 lg:col-span-2 px-3 py-1 text-xs font-semibold text-amber-900">Datos de ejemplo</p>

        <section className={card}>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ['Ingresos', month.income, 'text-gray-900'],
              ['Gastos', month.spent, 'text-gray-900'],
              ['Ahorro', month.income - month.spent, 'text-[#0d9488]'],
            ].map(([label, value, color]) => (
              <div key={label as string}>
                <p className="text-xs text-gray-500">{label}</p>
                <p className={`text-lg font-bold tabular-nums ${color}`}>{formatMoney(value as number)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 h-44 lg:h-64" aria-label="Ingresos y gastos de los últimos seis meses">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                barGap={2}
                margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
                onClick={(state) => {
                  const index = Number(state?.activeTooltipIndex)
                  if (Number.isInteger(index) && data[index]) setSelected(index)
                }}
              >
                <CartesianGrid vertical={false} stroke="#eef0f3" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                <YAxis width={44} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} tickCount={4} />
                <Bar dataKey="income" radius={[4, 4, 0, 0]}>
                  {data.map((item) => (
                    <Cell key={item.index} fill="#A8D5E2" fillOpacity={item.index === selected ? 1 : 0.45} />
                  ))}
                </Bar>
                <Bar dataKey="spent" radius={[4, 4, 0, 0]}>
                  {data.map((item) => (
                    <Cell key={item.index} fill="#f18a8a" fillOpacity={item.index === selected ? 1 : 0.45} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-center gap-4 text-xs text-gray-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#A8D5E2]" /> Ingresos
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#f18a8a]" /> Gastos
            </span>
            <span className="font-medium text-gray-900">Toca un mes</span>
          </div>
        </section>

        <section className={card}>
          <h2 className="mb-3 font-semibold text-gray-900">En qué se fue {month.long}</h2>
          <ul className="space-y-3">
            {rows.map((item) => (
              <li key={item.name}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-gray-900">
                    {item.emoji} {item.name}
                  </span>
                  <span className="tabular-nums text-gray-900">
                    <strong>{formatMoney(item.months[selected])}</strong> <span className="text-gray-500">{Math.round((item.months[selected] / month.spent) * 100)} %</span>
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full transition-all duration-500" style={{ width: `${(item.months[selected] / max) * 100}%`, background: item.color }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="mb-3 font-semibold text-gray-900">Cómo vas con el presupuesto</h2>
          <ul className="space-y-3">
            {BUDGETS.map((budget) => {
              const spent = EXAMPLE.filter((item) => item.partida === budget.name).reduce((sum, item) => sum + item.months[selected], 0)
              const over = spent > budget.amount
              return (
                <li key={budget.name}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-gray-900">
                      {budget.emoji} {budget.name}
                    </span>
                    <span className={`tabular-nums ${over ? 'font-semibold text-red-700' : 'text-gray-600'}`}>{over ? `Te pasas ${formatMoney(spent - budget.amount)}` : `Quedan ${formatMoney(budget.amount - spent)}`}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-gray-100">
                    <div className={`h-2 rounded-full transition-all duration-500 ${over ? 'bg-[#E5636B]' : 'bg-[#2FB394]'}`} style={{ width: `${Math.min((spent / budget.amount) * 100, 100)}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className={card}>
          <div className="flex justify-between gap-3">
            <h2 className="font-semibold text-gray-900">🏷️ Viaje a Lisboa</h2>
            <strong className="tabular-nums text-gray-900">{formatMoney(TRIP.reduce((sum, [, amount]) => sum + amount, 0))}</strong>
          </div>
          <p className="mb-2 text-sm text-gray-600">Lo que suma una tag, aunque pagaras en meses distintos.</p>
          <ul className="divide-y divide-gray-100 text-sm">
            {TRIP.map(([name, amount]) => (
              <li key={name} className="flex justify-between py-2 text-gray-700">
                <span>{name}</span>
                <span className="tabular-nums">{formatMoney(amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
  )
}

export function AnalyticsStep({ idFamily, onConfirm }: StepProps) {
  const router = useRouter()
  return (
    <>
      <AnalyticsExample />
      <Footer
        label="Abrir mi analítica"
        onClick={() => {
          onConfirm()
          router.push(`/analytics?family=${idFamily}&guia=1`)
        }}
        onSkip={onConfirm}
        skipLabel="Siguiente paso"
      />
    </>
  )
}
