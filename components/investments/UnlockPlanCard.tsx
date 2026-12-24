'use client'

import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { unlockPlan, type PrivateSummary, type UnlockPoint } from '@/lib/investments/private'
import { C, Card, CardTitle, DISPLAY, ToggleChip, fmtDate, fmtEur, fmtNum, fmtSigned, toneOf } from './ui'

const PAY = '#3B6FB6'
const GAIN = '#1F9D6B'
type Mode = 'month' | 'total'
type Amounts = Pick<UnlockPoint, 'shares' | 'costEur' | 'valueEur' | 'gainEur'>

const monthLabel = (key: string, long = false) => (key === 'now' ? 'Ahora' : fmtDate(`${key}-01`, long ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' }))
const amountsOf = (p: UnlockPoint, mode: Mode): Amounts => (mode === 'month' ? p : p.total)

/** Lo que se irá desbloqueando mes a mes, con el precio actual de la acción. */
export function UnlockPlanCard({ summary, priceLabel }: { summary: PrivateSummary; priceLabel: string }) {
  const [mode, setMode] = useState<Mode>('month')
  const [picked, setPicked] = useState<string | null>(null)
  const plan = useMemo(() => unlockPlan(summary), [summary])
  if (plan.length === 0) return null

  const selected = plan.find((p) => p.key === picked) ?? plan[0]
  const now = amountsOf(selected, mode)
  const rows = plan.map((p) => {
    const a = amountsOf(p, mode)
    return { key: p.key, pay: a.costEur, gain: Math.max(0, a.gainEur) }
  })
  const years = Array.from(new Set(plan.map((p) => (p.key === 'now' ? 'Ahora' : p.key.slice(0, 4))))).map((year) => {
    const points = plan.filter((p) => (year === 'Ahora' ? p.key === 'now' : p.key.startsWith(year)))
    const sum = (k: keyof Amounts) => points.reduce((s, p) => s + p[k], 0)
    return { year, points, sum: { shares: sum('shares'), costEur: sum('costEur'), valueEur: sum('valueEur'), gainEur: sum('gainEur') } }
  })

  return (
    <Card>
      <CardTitle>Lo que iré desbloqueando</CardTitle>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <ToggleChip active={mode === 'month'} onClick={() => setMode('month')}>Cada mes</ToggleChip>
        <ToggleChip active={mode === 'total'} onClick={() => setMode('total')}>Todas mis acciones</ToggleChip>
      </div>
      <p className="mt-2 text-[12.5px] text-[#5E636E]">
        {mode === 'month' ? 'Lo que se desbloquea en cada mes.' : 'Todo lo que tendrías en cada mes si vas comprando cada desbloqueo, con lo que ya tienes.'} Con la acción a {priceLabel}, antes de impuestos.
      </p>

      <div className="mt-3 rounded-xl bg-[#F7F7F5] p-3" aria-live="polite">
        <p className="text-[14px] font-semibold first-letter:uppercase">{monthLabel(selected.key, true)}</p>
        <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          <Figure label={mode === 'month' ? 'Se desbloquean' : 'Tendrías'} value={`${fmtNum(now.shares)} acciones`} />
          <Figure label={mode === 'month' ? 'Pagarías' : 'Habrías pagado'} value={fmtEur(now.costEur)} dot={PAY} />
          <Figure label="Beneficio" value={fmtSigned(now.gainEur)} dot={GAIN} color={toneOf(now.gainEur)} />
          <Figure label="Valdrían" value={fmtEur(now.valueEur)} />
        </dl>
      </div>

      <div className="mt-3 h-56 w-full cursor-pointer">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="18%" onClick={(state) => state?.activeLabel != null && setPicked(String(state.activeLabel))}>
            <CartesianGrid stroke="rgba(18,20,24,0.06)" vertical={false} />
            <XAxis dataKey="key" tickFormatter={(k) => monthLabel(String(k))} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tickFormatter={(v) => `${Number(v).toLocaleString('es-ES')} €`} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} width={58} />
            <Tooltip
              cursor={{ fill: 'rgba(18,20,24,0.05)' }}
              formatter={(v, name) => [fmtEur(Number(v)), name === 'pay' ? (mode === 'month' ? 'Pagarías' : 'Habrías pagado') : 'Beneficio']}
              labelFormatter={(k) => monthLabel(String(k), true)}
              contentStyle={{ borderRadius: 12, border: '1px solid rgba(18,20,24,0.1)', fontSize: 12 }}
              itemStyle={{ color: C.ink }}
            />
            {([['pay', PAY], ['gain', GAIN]] as const).map(([k, color]) => (
              <Bar key={k} dataKey={k} stackId="a" fill={color} maxBarSize={24} radius={k === 'gain' ? [3, 3, 0, 0] : 0} stroke="#FFFFFF" strokeWidth={1} isAnimationActive={false}>
                {rows.map((r) => (
                  <Cell key={r.key} fillOpacity={r.key === selected.key ? 1 : 0.6} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#5E636E]">
        <Key color={PAY}>Lo que pagas</Key>
        <Key color={GAIN}>Beneficio</Key>
        <span>La barra entera es lo que valdrían. Toca un mes para ver sus cifras.</span>
      </div>

      <h3 className="mb-1 mt-5 text-[13px] font-semibold">Lo que se desbloquea cada año</h3>
      <div className="text-[12.5px] tabular-nums">
        <Row head cells={['', 'Acciones', 'Pagas', 'Valdrían', 'Beneficio']} />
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
    </Card>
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
