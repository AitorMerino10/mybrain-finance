'use client'

import { useMemo } from 'react'
import { buildCashIncome, type CashIncome } from '@/lib/investments/cash'
import type { InvestmentData, Position } from '@/lib/investments/types'
import { useHidden } from '@/lib/investments/hidden'
import { C, Card, CardTitle, DISPLAY, OP_LABEL, fmtDate, fmtEur, fmtPct, fmtShare, fmtSigned, toneOf } from './ui'

/** Lo que rinden las cuentas remuneradas según el saldo. Meter o sacar dinero se ve en el interés, no como ganancia o pérdida. */
export function CashIncomeCard({ data, open }: { data: InvestmentData; open: Position[] }) {
  const accounts = useMemo(() => buildCashIncome(data, open), [data, open])
  return (
    <>
      {accounts.map((a) => (
        <Account key={a.position.key} a={a} />
      ))}
    </>
  )
}

function Account({ a }: { a: CashIncome }) {
  const hidden = useHidden()
  const top = Math.max(...a.months.map((m) => m.amount), 1e-9)
  const rate = `${String(a.ratePct).replace('.', ',')} % al año`
  return (
    <Card id="interes-cuenta">
      <CardTitle right={<span className="shrink-0 text-xs text-[#5E636E]">{rate}</span>}>Lo que te da la {a.position.instrument.name.replace(/^C/, 'c')}</CardTitle>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {!hidden && (
          <div>
            <p className="text-[12px] text-[#5E636E]">Con el saldo de hoy, al mes</p>
            <p className="mt-0.5 text-[28px] font-semibold leading-tight" style={{ fontFamily: DISPLAY }}>{fmtEur(a.perMonth, true)}</p>
            <p className="mt-0.5 text-[12px] text-[#5E636E]">Saldo: {fmtEur(a.balance)}</p>
          </div>
        )}
        <div>
          <p className="text-[12px] font-semibold text-[#3A3F48]">{hidden ? 'Interés de cada mes, sobre el saldo medio' : 'Interés de cada mes'}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {a.months.map((m) => (
              <li key={m.month} className="text-[12.5px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#3A3F48]">
                    {fmtDate(`${m.month}-15`, { month: 'long' })}
                    {m.estimated && <span className="text-[#5E636E]"> · estimado</span>}
                    {!hidden && <span className="text-[#5E636E]"> · saldo medio {fmtEur(m.balance)}</span>}
                  </span>
                  <span className="shrink-0 font-semibold" style={{ fontFamily: DISPLAY }}>{hidden ? fmtShare(m.balance > 0 ? m.amount / m.balance : null, 2) : fmtEur(m.amount, true)}</span>
                </div>
                {!hidden && (
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[rgba(18,20,24,0.06)]">
                    <div className="h-full rounded-full" style={{ width: `${(m.amount / top) * 100}%`, background: C.mint, opacity: m.estimated ? 0.55 : 1 }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
        {a.moves.length > 0 && (
          <div>
            <p className="text-[12px] font-semibold text-[#3A3F48]">Cómo cambia el interés al meter o sacar</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {a.moves.map((m) => (
                <li key={m.id} className="flex items-baseline justify-between gap-2 text-[12.5px]">
                  <span className="text-[#3A3F48]">
                    {fmtDate(m.date, { day: 'numeric', month: 'short' })} · {OP_LABEL[m.type]}
                    {!hidden && ` de ${fmtEur(m.amount)}`}
                  </span>
                  <span className="shrink-0 font-semibold" style={{ fontFamily: DISPLAY, color: toneOf(m.monthly) }}>
                    {hidden ? fmtPct(m.pct) : `${fmtSigned(m.monthly, true)} al mes`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="mt-3 text-[11.5px] text-[#5E636E]">
        {a.months.some((m) => m.estimated) ? 'Lo estimado usa el saldo de cada día y el tipo de ahora. ' : ''}El interés de un mes cambia con el saldo y también si el banco cambia el tipo.
      </p>
    </Card>
  )
}
