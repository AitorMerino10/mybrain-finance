'use client'

import { useMemo } from 'react'
import type { InvestmentData, Position } from '@/lib/investments/types'
import { useHidden } from '@/lib/investments/hidden'
import { C, Card, CardTitle, DISPLAY, Empty, Pill, fmtDate, fmtEur, fmtShare } from './ui'

export function DividendsTab({ data, open }: { data: InvestmentData; open: Position[] }) {
  const hidden = useHidden()
  const portfolio = open.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  /** Importe, o con el modo oculto su % sobre `base` (por defecto, lo que vale hoy la cartera). */
  const amount = (n: number, base = portfolio) => (hidden ? fmtShare(base > 0 ? n / base : null, 2) : fmtEur(n))
  const names = useMemo(() => new Map(data.instruments.map((i) => [i.id, i.name])), [data.instruments])
  const income = data.operations.filter((o) => o.type === 'dividend' || o.type === 'interest')
  const fees = data.operations.filter((o) => o.type === 'fee')

  const years = Array.from(new Set([...income, ...fees].map((o) => o.date.slice(0, 4)))).sort().reverse()

  // Coste de las operaciones (comisiones y cambio de divisa) y coste anual estimado de los fondos (TER sobre su valor actual)
  const tradeCosts = data.operations
    .filter((o) => ['buy', 'sell', 'subscription', 'redemption', 'transfer_in', 'transfer_out'].includes(o.type))
    .reduce((s, o) => s + o.feesEur + o.fxCostEur, 0)
  const funds = open.filter((p) => p.instrument.terPct != null && p.instrument.terPct > 0)
  const terYear = funds.reduce((s, p) => s + ((p.valueEur ?? p.investedEur) * (p.instrument.terPct ?? 0)) / 100, 0)
  const incentiveYear = funds.reduce((s, p) => s + ((p.valueEur ?? p.investedEur) * (p.instrument.incentivePct ?? 0)) / 100, 0)
  const allDivFees = data.operations.filter((o) => o.type === 'dividend').reduce((s, o) => s + o.feesEur, 0)
  const allFees = data.operations.filter((o) => o.type === 'fee').reduce((s, o) => s + o.amountEur, 0)

  return (
    <div className="flex flex-col gap-4">
      <Card id="costes">
        <CardTitle>Lo que nos cuesta</CardTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Comisiones de compra y venta (y cambio)" value={amount(tradeCosts)} />
          <Stat label="Comisiones de cobro de dividendos" value={amount(allDivFees)} />
          <Stat label="Custodia y otras" value={amount(allFees)} />
          <Stat label="Fondos: coste al año (estimado)" value={amount(terYear)} />
        </div>
        {hidden && <p className="mt-2 text-[12px] text-[#5E636E]">En % de lo que vale hoy la cartera.</p>}
        {funds.length > 0 && (
          <p className="mt-2 text-[12px] text-[#5E636E]">
            El coste de los fondos no sale en ningún recibo: va dentro de su valor. Es el TER de cada fondo sobre lo que vale hoy
            {incentiveYear > 0 ? `; de eso, unos ${amount(incentiveYear)} al año van a Santander como incentivo` : ''}.
          </p>
        )}
      </Card>
      {years.length === 0 && <Empty>Aún no hay dividendos, intereses ni comisiones apuntados.</Empty>}
      {years.map((year) => {
        const inc = income.filter((o) => o.date.startsWith(year))
        const fee = fees.filter((o) => o.date.startsWith(year))
        const divs = inc.filter((o) => o.type === 'dividend')
        const gross = divs.reduce((s, o) => s + o.amountEur, 0)
        const divFees = divs.reduce((s, o) => s + o.feesEur, 0)
        const net = divs.reduce((s, o) => s + (o.netEur ?? o.amountEur - o.feesEur - o.taxEur), 0)
        const interest = inc.filter((o) => o.type === 'interest').reduce((s, o) => s + o.amountEur, 0)
        const custody = fee.reduce((s, o) => s + o.amountEur, 0)
        const netOf = (o: (typeof divs)[number]) => o.netEur ?? o.amountEur - o.feesEur - o.taxEur
        return (
          <div key={year} className="flex flex-col gap-3">
            <h2 className="text-[20px] font-semibold" style={{ fontFamily: DISPLAY }}>{year}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Dividendos brutos" value={amount(gross)} />
              <Stat label={hidden ? 'Comisiones de cobro (de los dividendos)' : 'Comisiones de cobro'} value={`−${amount(divFees, gross)}`} />
              <Stat label={hidden ? 'Llegó a la cuenta (de los dividendos)' : 'Llegó a la cuenta'} value={amount(net, gross)} />
              <Stat label="Intereses" value={amount(interest)} />
            </div>
            {divs.length > 0 && (
              <Card>
                <CardTitle right={gross > 0 ? <Pill tone="warn">El banco se quedó el {Math.round((divFees / gross) * 100)} %</Pill> : null}>Cobros</CardTitle>
                <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                  {divs.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{names.get(o.instrumentId)}</p>
                        <p className="text-[12px] text-[#5E636E]">
                          {fmtDate(o.date)}
                          {o.isDateApprox ? ' · bruto estimado' : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right" style={{ fontFamily: DISPLAY }}>
                        {hidden ? (
                          <p className="text-[12px]" style={{ color: C.muted }}>
                            comisión {fmtShare(o.amountEur > 0 ? o.feesEur / o.amountEur : null)} · neto {fmtShare(o.amountEur > 0 ? netOf(o) / o.amountEur : null)}
                          </p>
                        ) : (
                          <>
                            <p>{fmtEur(o.amountEur, true)}</p>
                            <p className="text-[12px]" style={{ color: C.muted }}>−{fmtEur(o.feesEur, true)} · neto {fmtEur(o.netEur, true)}</p>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {fee.length > 0 && (
              <Card>
                <CardTitle right={<span className="text-sm font-semibold" style={{ fontFamily: DISPLAY }}>−{hidden ? amount(custody) : fmtEur(custody, true)}</span>}>
                  Comisiones de custodia y otras
                </CardTitle>
                <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                  {fee.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{names.get(o.instrumentId)}</p>
                        <p className="text-[12px] text-[#5E636E]">{fmtDate(o.date)} · {o.note}</p>
                      </div>
                      <span className="shrink-0" style={{ fontFamily: DISPLAY }}>{hidden ? amount(o.amountEur) : fmtEur(o.amountEur, true)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-black/5">
      <p className="text-[11px] text-[#5E636E]">{label}</p>
      <p className="mt-0.5 text-[16px] font-semibold" style={{ fontFamily: DISPLAY, color }}>{value}</p>
    </div>
  )
}
