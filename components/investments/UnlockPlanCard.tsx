'use client'

import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { unlockPlan, type PrivateSummary, type UnlockPoint } from '@/lib/investments/private'
import { C, Card, CardTitle, ToggleChip, fmtDate, fmtEur, fmtNum, fmtSigned, toneOf } from './ui'

const PAY = '#3B6FB6'
const VALUE = '#1F9D6B'
type Mode = 'month' | 'total'
type Amounts = Pick<UnlockPoint, 'shares' | 'costEur' | 'valueEur' | 'gainEur'>

const monthLabel = (key: string, long = false) => (key === 'now' ? 'Ahora' : fmtDate(`${key}-01`, long ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' }))
const amountsOf = (p: UnlockPoint, mode: Mode): Amounts => (mode === 'month' ? p : p.total)

/** Lo que se irá desbloqueando mes a mes, con el precio actual de la acción. */
export function UnlockPlanCard({ summary }: { summary: PrivateSummary }) {
  const [mode, setMode] = useState<Mode>('month')
  const plan = useMemo(() => unlockPlan(summary), [summary])
  if (plan.length === 0) return null

  const costLabel = mode === 'month' ? 'Me cuestan' : 'Habré pagado'
  const rows: ChartRow[] = plan.map((p) => {
    const a = amountsOf(p, mode)
    return { shares: a.shares, costEur: a.costEur, valueEur: a.valueEur, gainEur: a.gainEur, key: p.key, rest: Math.max(0, a.gainEur) }
  })
  const years = Array.from(new Set(plan.map((p) => (p.key === 'now' ? 'Ahora' : p.key.slice(0, 4))))).map((year) => {
    const points = plan.filter((p) => (year === 'Ahora' ? p.key === 'now' : p.key.startsWith(year)))
    const sum = (k: keyof Amounts) => points.reduce((s, p) => s + p[k], 0)
    return { year, points, sum: { shares: sum('shares'), costEur: sum('costEur'), valueEur: sum('valueEur'), gainEur: sum('gainEur') } }
  })

  return (
    <Card>
      <CardTitle>Lo que se desbloquea cada mes</CardTitle>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <ToggleChip active={mode === 'month'} onClick={() => setMode('month')}>Mes a mes</ToggleChip>
        <ToggleChip active={mode === 'total'} onClick={() => setMode('total')}>Acumulado</ToggleChip>
      </div>
      {mode === 'total' && <p className="mt-2 text-[12.5px] text-[#5E636E]">Lo que tendrías cada mes si vas comprando todo, contando lo que ya tienes.</p>}

      <div className="mt-3 h-64 w-full [&_*:focus]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="18%">
            <CartesianGrid stroke="rgba(18,20,24,0.06)" vertical={false} />
            <XAxis dataKey="key" tickFormatter={(k) => monthLabel(String(k))} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tickFormatter={(v) => fmtEur(Number(v))} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} width={58} />
            <Tooltip cursor={{ fill: 'rgba(18,20,24,0.06)' }} content={({ active, payload }) => (active && payload?.[0] ? <MonthDetail row={payload[0].payload as ChartRow} costLabel={costLabel} /> : null)} />
            <Bar dataKey="costEur" stackId="a" fill={PAY} maxBarSize={24} stroke="#FFFFFF" strokeWidth={1} isAnimationActive={false} />
            <Bar dataKey="rest" stackId="a" fill={VALUE} maxBarSize={24} radius={[3, 3, 0, 0]} stroke="#FFFFFF" strokeWidth={1} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#5E636E]">
        <Key color={PAY}>{costLabel}</Key>
        <Key color={VALUE}>Valen (la barra entera)</Key>
      </div>

      <details className="group/table mt-4">
        <summary className="cursor-pointer text-[13px] text-[#5E636E] underline">Ver lo de cada mes en una tabla</summary>
        <div className="mt-2 text-[12.5px] tabular-nums">
          <Row head cells={['', 'Acciones', 'Cuestan', 'Valen', 'Beneficio']} />
          {years.map((y) =>
            y.year === 'Ahora' ? (
              <Row key={y.year} cells={cells('Ahora', y.sum)} />
            ) : (
              <details key={y.year} className="group">
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <Row cells={cells(y.year, y.sum)} arrow />
                </summary>
                <div className="bg-[#F7F7F5] text-[#5E636E]">
                  {y.points.map((p) => (
                    <Row key={p.key} cells={cells(fmtDate(`${p.key}-01`, { month: 'short' }), p)} />
                  ))}
                </div>
              </details>
            ),
          )}
        </div>
      </details>
    </Card>
  )
}

type ChartRow = Amounts & { key: string; rest: number }

/** Lo que sale al pasar por encima de un mes, o al tocarlo en el móvil. */
function MonthDetail({ row, costLabel }: { row: ChartRow; costLabel: string }) {
  return (
    <div className="rounded-xl border border-[rgba(18,20,24,0.1)] bg-white p-3 text-[12.5px] shadow-sm">
      <p className="mb-1 font-semibold first-letter:uppercase">{monthLabel(row.key, true)}</p>
      <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 tabular-nums">
        <Line label="Acciones" value={fmtNum(row.shares)} />
        <Line label="Valen" value={fmtEur(row.valueEur)} dot={VALUE} />
        <Line label={costLabel} value={fmtEur(row.costEur)} dot={PAY} />
        <Line label="Beneficio" value={fmtSigned(row.gainEur)} color={toneOf(row.gainEur)} />
      </dl>
    </div>
  )
}

function Line({ label, value, dot, color }: { label: string; value: string; dot?: string; color?: string }) {
  return (
    <>
      <dt className="flex items-center gap-1.5 text-[#5E636E]">
        <span className="h-2 w-2 rounded-full" style={{ background: dot ?? 'transparent' }} />
        {label}
      </dt>
      <dd className="text-right font-medium" style={{ color }}>{value}</dd>
    </>
  )
}

const cells = (label: string, a: Amounts) => [label, fmtNum(a.shares), fmtEur(a.costEur), fmtEur(a.valueEur), fmtSigned(a.gainEur)]

function Row({ cells: list, head = false, arrow = false }: { cells: string[]; head?: boolean; arrow?: boolean }) {
  return (
    <div className={`grid grid-cols-[1.1fr_1fr_1fr_1fr_1fr] gap-2 border-b border-[rgba(18,20,24,0.08)] px-1 py-2 ${head ? 'text-[11.5px] text-[#5E636E]' : ''}`}>
      {list.map((c, i) => (
        <span key={i} className={i === 0 ? 'font-medium' : 'text-right'}>
          {c}
          {i === 0 && arrow && <span aria-hidden className="ml-1 inline-block text-[#5E636E] transition-transform group-open:rotate-90">›</span>}
        </span>
      ))}
    </div>
  )
}

function Key({ color, children }: { color: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {children}
    </span>
  )
}
