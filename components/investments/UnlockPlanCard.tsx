'use client'

import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { unlockPlan, type PrivateSummary, type UnlockPoint } from '@/lib/investments/private'
import { C, Card, CardTitle, DISPLAY, ToggleChip, fmtDate, fmtEur, fmtNum, fmtSigned, toneOf } from './ui'

const PAY = '#3B6FB6'
const VALUE = '#1F9D6B'
const SHARES = C.ink
type Mode = 'month' | 'total'
type Amounts = Pick<UnlockPoint, 'shares' | 'costEur' | 'valueEur' | 'gainEur'>

const monthLabel = (key: string, long = false) => (key === 'now' ? 'Ahora' : fmtDate(`${key}-01`, long ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' }))
const amountsOf = (p: UnlockPoint, mode: Mode): Amounts => (mode === 'month' ? p : p.total)

/** Lo que se irá desbloqueando mes a mes, con el precio actual de la acción. */
export function UnlockPlanCard({ summary }: { summary: PrivateSummary }) {
  const [mode, setMode] = useState<Mode>('month')
  const [picked, setPicked] = useState<string | null>(null)
  const plan = useMemo(() => unlockPlan(summary), [summary])
  if (plan.length === 0) return null

  const index = Math.max(0, plan.findIndex((p) => p.key === picked))
  const selected = plan[index]
  const costLabel = mode === 'month' ? 'Me cuestan' : 'Habré pagado'
  const now = amountsOf(selected, mode)
  const rows: ChartRow[] = plan.map((p) => {
    const a = amountsOf(p, mode)
    return { key: p.key, shares: a.shares, pay: a.costEur, rest: Math.max(0, a.gainEur), value: a.valueEur }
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

      <div className="mt-3 rounded-xl bg-[#F7F7F5] p-3.5" aria-live="polite">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[14px] font-semibold first-letter:uppercase">{monthLabel(selected.key, true)}</p>
          <div className="-my-2 -mr-2 flex">
            <Step label="Mes anterior" disabled={index === 0} onClick={() => setPicked(plan[index - 1].key)}>‹</Step>
            <Step label="Mes siguiente" disabled={index === plan.length - 1} onClick={() => setPicked(plan[index + 1].key)}>›</Step>
          </div>
        </div>
        <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          <Figure label="Acciones" value={fmtNum(now.shares)} dot={SHARES} />
          <Figure label={costLabel} value={fmtEur(now.costEur)} dot={PAY} />
          <Figure label="Valen" value={fmtEur(now.valueEur)} dot={VALUE} />
          <Figure label="Beneficio" value={fmtSigned(now.gainEur)} color={toneOf(now.gainEur)} />
        </dl>
      </div>

      <h3 className="mt-4 text-[13px] font-semibold">Número de acciones</h3>
      <Plot rows={rows} bars={[['shares', SHARES, 'Acciones']]} format={(n) => fmtNum(n)} selected={selected.key} onPick={setPicked} height="h-32" />

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-[13px] font-semibold">Euros</h3>
        <div className="flex gap-4 text-[11.5px] text-[#5E636E]">
          <Key color={PAY}>{costLabel}</Key>
          <Key color={VALUE}>Valen (la barra entera)</Key>
        </div>
      </div>
      <Plot rows={rows} bars={[['pay', PAY, costLabel], ['rest', VALUE, 'Valen']]} format={(n) => fmtEur(n)} selected={selected.key} onPick={setPicked} height="h-52" />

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

type ChartRow = { key: string; shares: number; pay: number; rest: number; value: number }

/** Una gráfica de barras por mes. Las dos comparten meses, para leerlas una encima de la otra. */
function Plot({
  rows,
  bars,
  format,
  selected,
  onPick,
  height,
}: {
  rows: ChartRow[]
  bars: [keyof ChartRow, string, string][]
  format: (n: number) => string
  selected: string
  onPick: (key: string) => void
  height: string
}) {
  return (
    <div className={`mt-2 w-full cursor-pointer [&_.recharts-surface]:outline-none ${height}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} syncId="desbloqueos" margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="18%" onClick={(state) => state?.activeLabel != null && onPick(String(state.activeLabel))}>
          <CartesianGrid stroke="rgba(18,20,24,0.06)" vertical={false} />
          <XAxis dataKey="key" tickFormatter={(k) => monthLabel(String(k))} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis tickFormatter={(v) => format(Number(v))} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} width={58} tickCount={4} />
          <Tooltip
            cursor={{ fill: 'rgba(18,20,24,0.05)' }}
            // «rest» es lo que falta hasta el valor: se enseña el valor entero
            formatter={(v, name, item) => [format(name === 'Valen' ? Number(item?.payload?.value) : Number(v)), name]}
            labelFormatter={(k) => monthLabel(String(k), true)}
            contentStyle={{ borderRadius: 12, border: '1px solid rgba(18,20,24,0.1)', fontSize: 12 }}
            itemStyle={{ color: C.ink }}
          />
          {bars.map(([k, color, name], i) => (
            <Bar key={k} dataKey={k} name={name} stackId="a" fill={color} maxBarSize={24} radius={i === bars.length - 1 ? [3, 3, 0, 0] : 0} stroke="#FFFFFF" strokeWidth={bars.length > 1 ? 1 : 0} isAnimationActive={false}>
              {rows.map((r) => (
                <Cell key={r.key} fillOpacity={r.key === selected ? 1 : 0.6} />
              ))}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function Step({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="flex h-11 w-11 items-center justify-center rounded-lg text-[22px] leading-none hover:bg-black/5 disabled:opacity-30">
      {children}
    </button>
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

function Figure({ label, value, dot, color }: { label: string; value: string; dot?: string; color?: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11.5px] text-[#5E636E]">
        {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} />}
        {label}
      </dt>
      <dd className="text-[16px] font-semibold" style={{ fontFamily: DISPLAY, color: color ?? C.ink }}>{value}</dd>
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
