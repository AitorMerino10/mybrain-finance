'use client'

import { useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Broker, InvestmentData, Position } from '@/lib/investments/types'
import { buildEvolution, positionSeries } from '@/lib/investments/positions'
import { BROKER_COLOR, BrokerBadge, C, Card, CardTitle, DISPLAY, Empty, Pill, ToggleChip, fmtDate, fmtEur, fmtNum, fmtPct, fmtSigned, toneOf } from './ui'

export const KIND_LABEL: Record<string, string> = {
  stock: 'Acción',
  fund: 'Fondo',
  index_fund: 'Indexado',
  etf: 'ETF',
  money_market: 'Monetario',
  fixed_income: 'Renta fija',
  cash_account: 'Cuenta remunerada',
  unlisted: 'No cotiza',
}

const RANGES = [
  { key: '1m', label: '1 mes', days: 31 },
  { key: '3m', label: '3 meses', days: 92 },
  { key: 'ytd', label: 'Este año', days: null },
  { key: 'all', label: 'Todo', days: null },
] as const
type RangeKey = (typeof RANGES)[number]['key']

type Point = { date: string; value: number; invested: number }

function cut(points: Point[], range: RangeKey) {
  if (points.length === 0) return points
  const last = points[points.length - 1].date
  if (range === 'all') return points
  if (range === 'ytd') {
    const startYear = `${last.slice(0, 4)}-01-01`
    // Incluye el último punto del año anterior como punto de partida.
    const idx = points.findIndex((p) => p.date >= startYear)
    return points.slice(Math.max(0, idx - 1))
  }
  const days = RANGES.find((r) => r.key === range)!.days!
  const from = new Date(new Date(`${last}T12:00:00Z`).getTime() - days * 86400000).toISOString().slice(0, 10)
  const idx = points.findIndex((p) => p.date >= from)
  return points.slice(Math.max(0, idx - 1))
}

export function SummaryTab({ data, open, closed }: { data: InvestmentData; open: Position[]; closed: Position[] }) {
  const [range, setRange] = useState<RangeKey>('all')
  const evolution = useMemo(() => buildEvolution(data), [data])
  const shown = cut(evolution, range)
  const total = open.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  const rangeGain = shown.length > 1 ? shown[shown.length - 1].value - shown[0].value : null

  return (
    <div className="flex flex-col gap-4">
      <Card id="evolucion">
        <CardTitle
          right={
            rangeGain != null ? (
              <span className="text-[13px] font-semibold" style={{ fontFamily: DISPLAY, color: toneOf(rangeGain) }}>
                {fmtSigned(rangeGain)} de valor
              </span>
            ) : null
          }
        >
          Cómo vamos
        </CardTitle>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {RANGES.map((r) => (
            <ToggleChip key={r.key} active={range === r.key} onClick={() => setRange(r.key)}>
              {r.label}
            </ToggleChip>
          ))}
        </div>
        {shown.length < 2 ? <Empty>Todavía no hay suficientes fotos para dibujar la línea.</Empty> : <EvolutionChart points={shown} height="h-64" />}
        <p className="mt-2 flex items-center gap-4 text-[11.5px] text-[#5E636E]">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-[#121418]" /> Valor
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-[#5E636E]" /> Lo que hemos metido
          </span>
        </p>
      </Card>

      <Card id="posiciones">
        <CardTitle right={<span className="text-xs text-[#5E636E]">{open.length} posiciones · toca una para ver su gráfica</span>}>
          Lo que tenemos
        </CardTitle>
        {open.length === 0 ? (
          <Empty>No hay posiciones abiertas.</Empty>
        ) : (
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {open.map((p) => (
              <PositionRow key={p.key} p={p} total={total} data={data} />
            ))}
          </ul>
        )}
      </Card>

      {closed.length > 0 && (
        <Card id="cerradas">
          <CardTitle>Ya no las tenemos</CardTitle>
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {closed.map((p) => {
              const ops = data.operations.filter((o) => o.instrumentId === p.instrument.id && o.broker === p.broker)
              const realized = ops.reduce((s, o) => s + (o.realizedPnlEur ?? 0), 0)
              const lastExit = ops.filter((o) => ['sell', 'redemption', 'transfer_out'].includes(o.type)).map((o) => o.date).sort().pop()
              return (
                <li key={p.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium">{p.instrument.name}</p>
                    <p className="text-[11.5px] text-[#5E636E]">{lastExit ? `Vendida el ${fmtDate(lastExit)}` : 'Cerrada'}</p>
                  </div>
                  <div className="text-right text-sm" style={{ fontFamily: DISPLAY }}>
                    <span style={{ color: toneOf(realized) }}>{fmtSigned(realized)}</span>
                    <p className="text-[11px] text-[#5E636E]">resultado</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}

function PositionRow({ p, total, data }: { p: Position; total: number; data: InvestmentData }) {
  const [open, setOpen] = useState(false)
  const weight = total > 0 ? (p.valueEur ?? p.investedEur) / total : 0
  const series = useMemo(() => (open ? positionSeries(data, p.key) : []), [open, data, p.key])
  return (
    <li className="py-3">
      <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold">{p.instrument.name}</p>
          <p className="mt-0.5 text-[12px] text-[#5E636E]">
            {KIND_LABEL[p.instrument.kind] ?? p.instrument.kind} · {fmtPct(weight).replace('+', '')} de la cartera
            {p.quantity != null && p.quantity > 0 && p.instrument.kind === 'stock' ? ` · ${fmtNum(p.quantity)} acciones` : ''}
          </p>
        </div>
        <div className="shrink-0 text-right" style={{ fontFamily: DISPLAY }}>
          <p className="text-[15px] font-semibold">{fmtEur(p.valueEur ?? p.investedEur)}</p>
          <p className="text-[12px]" style={{ color: toneOf(p.pnlEur) }}>
            {fmtSigned(p.pnlEur)} · {fmtPct(p.pnlPct)}
          </p>
          {p.weekChangeEur != null && (
            <p className="text-[11px]" style={{ color: toneOf(p.weekChangeEur) }}>
              semana {fmtPct(p.weekChangePct)}
            </p>
          )}
        </div>
      </button>
      {open && (
        <div className="mt-3 rounded-xl bg-[#F7F7F5] p-3">
          {series.length >= 2 ? <EvolutionChart points={series} height="h-40" /> : <p className="text-[12.5px] text-[#5E636E]">Aún no hay suficientes fotos de esta posición.</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#3A3F48]">
            <BrokerBadge broker={p.broker} />
            <span>Invertido {fmtEur(p.investedEur)}</span>
            {p.valueDate && <span>Valor a {fmtDate(p.valueDate)}</span>}
            {p.dividendsEur > 0 && <span>Dividendos {fmtEur(p.dividendsEur)}</span>}
            {p.costsEur > 0 && <span>Comisiones {fmtEur(p.costsEur)}</span>}
            {p.instrument.terPct != null && p.instrument.terPct > 0 && <span>Coste anual {String(p.instrument.terPct).replace('.', ',')} %</span>}
            {p.instrument.isin && <span>{p.instrument.isin}</span>}
          </div>
          {p.instrument.plan && <p className="mt-1.5 text-[12px] text-[#3A3F48]">Plan: {p.instrument.plan}</p>}
        </div>
      )}
    </li>
  )
}

export function EvolutionChart({ points, height = 'h-56' }: { points: Point[]; height?: string }) {
  const min = Math.min(...points.map((p) => Math.min(p.value, p.invested || p.value)))
  const max = Math.max(...points.map((p) => Math.max(p.value, p.invested)))
  const pad = (max - min) * 0.12 || max * 0.02
  const id = useMemo(() => `invFill${Math.random().toString(36).slice(2, 8)}`, [])
  const multiYear = points[0].date.slice(0, 4) !== points[points.length - 1].date.slice(0, 4)
  return (
    <div className={`${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.mint} stopOpacity={0.7} />
              <stop offset="100%" stopColor={C.mint} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(18,20,24,0.06)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(d) => fmtDate(d, multiYear ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })}
            tick={{ fontSize: 11, fill: C.muted }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={[Math.floor(min - pad), Math.ceil(max + pad)]}
            tickFormatter={(v) => (max >= 10000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`)}
            tick={{ fontSize: 11, fill: C.muted }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip
            formatter={(v, name) => [fmtEur(Number(v)), name === 'value' ? 'Valor' : 'Metido']}
            labelFormatter={(d) => fmtDate(String(d))}
            contentStyle={{ borderRadius: 12, border: '1px solid rgba(18,20,24,0.1)', fontSize: 12 }}
          />
          <Area type="monotone" dataKey="value" stroke={C.ink} strokeWidth={2} fill={`url(#${id})`} />
          <Line type="stepAfter" dataKey="invested" stroke={C.muted} strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Reparto por bróker (va en el histórico, no en la principal). */
export function BrokerSplit({ open }: { open: Position[] }) {
  const byBroker = (['santander', 'trade_republic', 'other'] as Broker[])
    .map((b) => {
      const list = open.filter((p) => p.broker === b)
      return { broker: b, value: list.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0), count: list.length }
    })
    .filter((b) => b.count > 0)
  const total = byBroker.reduce((s, b) => s + b.value, 0)
  if (byBroker.length === 0) return null
  return (
    <Card id="por-broker">
      <CardTitle>Dónde está el dinero</CardTitle>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full">
        {byBroker.map((b) => (
          <div key={b.broker} style={{ width: `${(b.value / total) * 100}%`, background: BROKER_COLOR[b.broker] }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {byBroker.map((b) => (
          <li key={b.broker} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <BrokerBadge broker={b.broker} />
              <Pill>{b.count} posiciones</Pill>
            </span>
            <span style={{ fontFamily: DISPLAY }}>
              {fmtEur(b.value)} <span className="text-[#5E636E]">· {fmtPct(b.value / total).replace('+', '')}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
