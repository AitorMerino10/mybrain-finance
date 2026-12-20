'use client'

import type { InvestmentData } from '@/lib/investments/types'
import { Card, CardTitle, DISPLAY, Empty, Pill, fmtDate } from './ui'

const STATUS = {
  active: { label: 'En vigor', tone: 'mint' as const },
  review: { label: 'A revisar', tone: 'warn' as const },
  broken: { label: 'Ya no se cumple', tone: 'down' as const },
  closed: { label: 'Cerrada', tone: 'neutral' as const },
}

export function ThesisTab({ data }: { data: InvestmentData }) {
  const names = new Map(data.instruments.map((i) => [i.id, i.name]))
  const watch = data.instruments.filter((i) => i.isWatchlist)
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardTitle>Tesis de las acciones sueltas</CardTitle>
        {data.theses.length === 0 ? (
          <Empty>Ninguna tesis escrita todavía.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.theses.map((t) => (
              <li key={t.id} className="rounded-xl bg-[#F7F7F5] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[15px] font-semibold" style={{ fontFamily: DISPLAY }}>{names.get(t.instrumentId)}</p>
                  <Pill tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Pill>
                  {t.maxWeightPct != null && <Pill>Máx. {t.maxWeightPct} % de la bolsa</Pill>}
                  {t.reviewDate && <span className="text-[12px] text-[#5E636E]">Revisar el {fmtDate(t.reviewDate)}</span>}
                </div>
                <p className="mt-1.5 text-[13.5px] text-[#2A2E36]">{t.thesis}</p>
                {t.conditions.length > 0 && (
                  <>
                    <p className="mt-2 text-[12px] font-medium text-[#5E636E]">Seguimos si se cumplen:</p>
                    <ul className="mt-1 flex flex-col gap-1 text-[13px]">
                      {t.conditions.map((c) => (
                        <li key={c} className="flex gap-2">
                          <span aria-hidden>☐</span>
                          {c}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Nuestras reglas</CardTitle>
        <ol className="flex flex-col gap-2 text-[13.5px] text-[#2A2E36]">
          {data.rules.map((r, i) => (
            <li key={r.id} className="flex gap-2.5">
              <span className="w-5 shrink-0 font-semibold text-[#1F7A66]" style={{ fontFamily: DISPLAY }}>{i + 1}</span>
              {r.rule}
            </li>
          ))}
        </ol>
      </Card>

      {watch.length > 0 && (
        <Card>
          <CardTitle>En el radar</CardTitle>
          <ul className="flex flex-col gap-2 text-[13.5px]">
            {watch.map((i) => (
              <li key={i.id}>
                <p className="font-medium">{i.name}</p>
                {(i.plan || i.note) && <p className="text-[12.5px] text-[#5E636E]">{i.plan ?? i.note}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
