'use client'

import { useMemo, useState } from 'react'
import type { Broker, BrokerDef, InvestmentData, Operation, OperationType } from '@/lib/investments/types'
import { BrokerBadge, brokerOf, C, Card, DISPLAY, Empty, OP_LABEL, Pill, ToggleChip, fmtDate, fmtEur, fmtNum, fmtSigned, inputClass, toneOf } from './ui'

const GROUPS: { key: string; label: string; types: OperationType[] }[] = [
  { key: 'trades', label: 'Compras y ventas', types: ['buy', 'sell', 'subscription', 'redemption', 'transfer_in', 'transfer_out'] },
  { key: 'cash', label: 'Cuenta remunerada: ingresos, retiradas e intereses', types: ['deposit', 'withdrawal', 'interest'] },
  { key: 'all', label: 'Todos los movimientos', types: [] },
]

const IN: OperationType[] = ['buy', 'subscription', 'transfer_in', 'deposit']
const OUT: OperationType[] = ['sell', 'redemption', 'transfer_out', 'withdrawal']

export function OperationsTab({
  data,
  onDelete,
  onEdit,
  onShowSignals,
  from,
  to,
}: {
  data: InvestmentData
  onDelete?: (op: Operation) => void
  onEdit?: (op: Operation) => void
  onShowSignals: (instrumentId: string) => void
  from: string
  to: string
}) {
  const [group, setGroup] = useState('trades')
  const [broker, setBroker] = useState<Broker | 'all'>('all')
  const [query, setQuery] = useState('')
  const names = useMemo(() => new Map(data.instruments.map((i) => [i.id, i.name])), [data.instruments])
  const brokers = Array.from(new Set(data.operations.map((o) => o.broker)))

  const types = GROUPS.find((g) => g.key === group)!.types
  const q = query.trim().toLowerCase()
  const list = data.operations.filter(
    (o) =>
      (types.length === 0 || types.includes(o.type)) &&
      (broker === 'all' || o.broker === broker) &&
      (!from || o.date >= from) &&
      (!to || o.date <= to) &&
      (!q || (names.get(o.instrumentId) ?? '').toLowerCase().includes(q)),
  )

  const byYear = new Map<string, Operation[]>()
  list.forEach((o) => byYear.set(o.date.slice(0, 4), [...(byYear.get(o.date.slice(0, 4)) ?? []), o]))

  const bought = list.filter((o) => IN.includes(o.type) && o.type !== 'deposit').reduce((s, o) => s + o.amountEur, 0)
  const sold = list.filter((o) => OUT.includes(o.type) && o.type !== 'withdrawal').reduce((s, o) => s + o.amountEur, 0)
  const realized = list.reduce((s, o) => s + (o.realizedPnlEur ?? 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {GROUPS.map((g) => (
          <ToggleChip key={g.key} active={group === g.key} onClick={() => setGroup(g.key)}>{g.label}</ToggleChip>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className={inputClass} placeholder="Buscar por nombre…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="flex gap-2 overflow-x-auto">
          <ToggleChip active={broker === 'all'} onClick={() => setBroker('all')}>Todos</ToggleChip>
          {brokers.map((b) => (
            <ToggleChip key={b} active={broker === b} onClick={() => setBroker(b)}>{brokerOf(data.brokers, b).name}</ToggleChip>
          ))}
        </div>
      </div>

      {group === 'trades' && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Total comprado" value={fmtEur(bought)} />
          <Stat label="Total vendido" value={fmtEur(sold)} />
          <Stat label="Ganado o perdido al vender" value={fmtSigned(realized)} color={toneOf(realized)} />
        </div>
      )}

      {list.length === 0 ? (
        <Empty>No hay operaciones con estos filtros.</Empty>
      ) : (
        Array.from(byYear.entries()).map(([year, ops]) => (
          <Card key={year}>
            <h2 className="mb-1 text-[15px] font-semibold text-[#5E636E]" style={{ fontFamily: DISPLAY }}>{year}</h2>
            <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
              {ops.map((o) => (
                <OperationRow key={o.id} op={o} brokerDef={brokerOf(data.brokers, o.broker)} name={names.get(o.instrumentId) ?? '—'} onDelete={onDelete && (() => onDelete(o))} onEdit={onEdit && (() => onEdit(o))} onShowSignals={() => onShowSignals(o.instrumentId)} nSignals={data.signals.filter((s) => s.instrumentId === o.instrumentId).length} />
              ))}
            </ul>
          </Card>
        ))
      )}
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3">
      <p className="text-[11px] text-[#5E636E]">{label}</p>
      <p className="mt-0.5 text-[16px] font-semibold" style={{ fontFamily: DISPLAY, color }}>{value}</p>
    </div>
  )
}

function OperationRow({
  op,
  brokerDef,
  name,
  onDelete,
  onEdit,
  onShowSignals,
  nSignals,
}: {
  op: Operation
  brokerDef: BrokerDef
  name: string
  onDelete?: () => void
  onEdit?: () => void
  onShowSignals: () => void
  nSignals: number
}) {
  const [open, setOpen] = useState(false)
  const sign = IN.includes(op.type) ? 'in' : OUT.includes(op.type) ? 'out' : 'other'
  const tone = op.type === 'buy' || op.type === 'subscription' ? 'mint' : op.type === 'sell' || op.type === 'redemption' ? 'ink' : 'neutral'
  return (
    <li className="py-2.5">
      <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone={tone}>{OP_LABEL[op.type]}</Pill>
            <span className="text-[12px] text-[#5E636E]">
              {fmtDate(op.date)}
              {op.isDateApprox ? ' (aprox.)' : ''}
            </span>
          </div>
          <p className="mt-1 truncate text-[14px] font-medium" style={{ color: C.ink }}>{name}</p>
          {op.quantity != null && (
            <p className="text-[12px] text-[#5E636E]">
              {fmtNum(op.quantity)} títulos{op.price != null ? ` a ${fmtNum(op.price)} ${op.priceCurrency ?? ''}` : ''}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right" style={{ fontFamily: DISPLAY }}>
          <p className="text-[14.5px] font-semibold">
            {sign === 'out' ? '−' : sign === 'in' ? '' : ''}
            {fmtEur(op.amountEur, true)}
          </p>
          {op.realizedPnlEur != null && (
            <p className="text-[12px]" style={{ color: toneOf(op.realizedPnlEur) }}>{fmtSigned(op.realizedPnlEur, true)}</p>
          )}
          {op.type === 'dividend' && op.netEur != null && <p className="text-[12px] text-[#5E636E]">neto {fmtEur(op.netEur, true)}</p>}
        </div>
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-1 rounded-xl bg-[#F7F7F5] p-3 text-[12.5px] text-[#3A3F48]">
          <div className="flex flex-wrap gap-2">
            <BrokerBadge broker={brokerDef} />
          </div>
          {op.feesEur > 0 && <p>Comisiones: {fmtEur(op.feesEur, true)}</p>}
          {op.fxCostEur > 0 && <p>Margen de cambio: {fmtEur(op.fxCostEur, true)}</p>}
          {op.taxEur > 0 && <p>Retenciones: {fmtEur(op.taxEur, true)}</p>}
          {op.note && <p>{op.note}</p>}
          {op.source && <p className="text-[#5E636E]">Fuente: {op.source}</p>}
          <div className="mt-2 flex gap-4">
            {onEdit && (
              <button type="button" onClick={onEdit} className="h-9 rounded-full bg-[#121418] px-4 text-[12.5px] font-semibold text-white">
                Editar
              </button>
            )}
            <button type="button" onClick={onShowSignals} className="h-9 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-4 text-[12.5px]">
              Ver señales ({nSignals})
            </button>
            {onDelete && (
              <button type="button" onClick={onDelete} className="text-[12px] font-medium text-[#A3442F] underline">
                Borrar operación
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  )
}
