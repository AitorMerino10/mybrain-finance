'use client'

import { useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Broker, InvestmentData, Position } from '@/lib/investments/types'
import { buildEvolution } from '@/lib/investments/positions'
import { BROKER_COLOR, BROKER_LABEL, BrokerBadge, C, Card, CardTitle, DISPLAY, Empty, Pill, ToggleChip, fmtDate, fmtEur, fmtNum, fmtPct, fmtSigned, toneOf } from './ui'

const KIND_LABEL: Record<string, string> = {
  stock: 'Acción',
  fund: 'Fondo',
  index_fund: 'Indexado',
  etf: 'ETF',
  money_market: 'Monetario',
  fixed_income: 'Renta fija',
  cash_account: 'Cuenta',
  unlisted: 'No cotiza',
}

export function SummaryTab({ data, open, closed }: { data: InvestmentData; open: Position[]; closed: Position[] }) {
  const [broker, setBroker] = useState<Broker | 'all'>('all')
  const evolution = useMemo(() => buildEvolution(data, broker), [data, broker])
  const visible = open.filter((p) => broker === 'all' || p.broker === broker)

  const byBroker = (['santander', 'trade_republic', 'other'] as Broker[])
    .map((b) => {
      const list = open.filter((p) => p.broker === b)
      return { broker: b, value: list.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0), count: list.length }
    })
    .filter((b) => b.count > 0)
  const total = byBroker.reduce((s, b) => s + b.value, 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        <ToggleChip active={broker === 'all'} onClick={() => setBroker('all')}>Todo</ToggleChip>
        {byBroker.map((b) => (
          <ToggleChip key={b.broker} active={broker === b.broker} onClick={() => setBroker(b.broker)}>
            {BROKER_LABEL[b.broker]}
          </ToggleChip>
        ))}
      </div>

      <Card id="evolucion">
        <CardTitle right={<span className="text-xs text-[#5E636E]">{evolution.length} {evolution.length === 1 ? 'foto' : 'fotos'}</span>}>
          Evolución semanal
        </CardTitle>
        {evolution.length < 2 ? (
          <Empty>
            Hay {evolution.length === 1 ? `una foto (${fmtDate(evolution[0].date)}: ${fmtEur(evolution[0].value)})` : 'ninguna foto'} todavía. El agente
            semanal guarda una cada lunes y aquí irá apareciendo la línea.
          </Empty>
        ) : (
          <EvolutionChart points={evolution} />
        )}
      </Card>

      {broker === 'all' && byBroker.length > 1 && (
        <Card id="por-broker">
          <CardTitle>Dónde está el dinero</CardTitle>
          <div className="flex h-3 w-full overflow-hidden rounded-full">
            {byBroker.map((b) => (
              <div key={b.broker} style={{ width: `${(b.value / total) * 100}%`, background: BROKER_COLOR[b.broker] }} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {byBroker.map((b) => (
              <div key={b.broker} className="flex items-center justify-between gap-2 text-sm">
                <BrokerBadge broker={b.broker} />
                <span style={{ fontFamily: DISPLAY }}>
                  {fmtEur(b.value)} <span className="text-[#5E636E]">· {fmtPct(b.value / total).replace('+', '')}</span>
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card id="posiciones">
        <CardTitle right={<span className="text-xs text-[#5E636E]">{visible.length} posiciones</span>}>Lo que tenemos hoy</CardTitle>
        {visible.length === 0 ? (
          <Empty>No hay posiciones abiertas.</Empty>
        ) : (
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {visible.map((p) => (
              <PositionRow key={p.key} p={p} total={total} />
            ))}
          </ul>
        )}
      </Card>

      {closed.length > 0 && (
        <Card id="cerradas">
          <CardTitle>Ya no las tenemos</CardTitle>
          <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
            {closed.map((p) => {
              const realized = data.operations
                .filter((o) => o.instrumentId === p.instrument.id && o.broker === p.broker && o.realizedPnlEur != null)
                .reduce((s, o) => s + (o.realizedPnlEur ?? 0), 0)
              return (
                <li key={p.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium" style={{ color: p.broker === 'santander' ? C.red : C.ink }}>{p.instrument.name}</p>
                    <BrokerBadge broker={p.broker} />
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

function PositionRow({ p, total }: { p: Position; total: number }) {
  const weight = total > 0 ? (p.valueEur ?? p.investedEur) / total : 0
  return (
    <li className="flex flex-col gap-1.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold" style={{ color: p.broker === 'santander' ? C.red : C.ink }}>
            {p.instrument.name}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <BrokerBadge broker={p.broker} />
            <Pill>{KIND_LABEL[p.instrument.kind] ?? p.instrument.kind}</Pill>
            {p.quantity != null && p.quantity > 0 && <span className="text-[11.5px] text-[#5E636E]">{fmtNum(p.quantity)} títulos</span>}
            {p.instrument.ticker && <span className="text-[11.5px] text-[#5E636E]">{p.instrument.ticker}</span>}
          </div>
        </div>
        <div className="shrink-0 text-right" style={{ fontFamily: DISPLAY }}>
          <p className="text-[15px] font-semibold">{fmtEur(p.valueEur ?? p.investedEur)}</p>
          <p className="text-[12px]" style={{ color: toneOf(p.pnlEur) }}>
            {fmtSigned(p.pnlEur)} · {fmtPct(p.pnlPct)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px] text-[#5E636E]">
        <span>
          Invertido {fmtEur(p.investedEur)} · {fmtPct(weight).replace('+', '')} de la cartera
          {p.valueDate ? ` · valor a ${fmtDate(p.valueDate, { day: 'numeric', month: 'short' })}` : ' · sin valorar'}
        </span>
        {p.weekChangeEur != null && (
          <span style={{ color: toneOf(p.weekChangeEur) }}>
            Semana {fmtSigned(p.weekChangeEur)} ({fmtPct(p.weekChangePct)})
          </span>
        )}
      </div>
      {p.instrument.plan && <p className="text-[11.5px] text-[#3A3F48]">Plan: {p.instrument.plan}</p>}
    </li>
  )
}

function EvolutionChart({ points }: { points: { date: string; value: number; invested: number }[] }) {
  const min = Math.min(...points.map((p) => Math.min(p.value, p.invested || p.value)))
  const max = Math.max(...points.map((p) => Math.max(p.value, p.invested)))
  const pad = (max - min) * 0.15 || max * 0.02
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="invFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.mint} stopOpacity={0.6} />
              <stop offset="100%" stopColor={C.mint} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(18,20,24,0.06)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d) => fmtDate(d, { day: 'numeric', month: 'short' })} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis domain={[Math.floor(min - pad), Math.ceil(max + pad)]} tickFormatter={(v) => `${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} width={40} />
          <Tooltip
            formatter={(v, name) => [fmtEur(Number(v)), name === 'value' ? 'Valor' : 'Invertido']}
            labelFormatter={(d) => fmtDate(String(d))}
            contentStyle={{ borderRadius: 12, border: '1px solid rgba(18,20,24,0.1)', fontSize: 12 }}
          />
          <Area type="monotone" dataKey="value" stroke={C.ink} strokeWidth={2} fill="url(#invFill)" />
          <Line type="stepAfter" dataKey="invested" stroke={C.muted} strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
