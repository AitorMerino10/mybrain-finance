'use client'

import { useMemo, useState } from 'react'
import type { AgentKey, InvestmentData, Report, Signal } from '@/lib/investments/types'
import { AGENTS } from '@/lib/investments/agents'
import { Card, CardTitle, DISPLAY, Empty, Pill, ToggleChip, fmtDate } from './ui'

const ACTION: Record<Signal['action'], { label: string; tone: 'up' | 'down' | 'mint' | 'warn' | 'neutral' | 'ink' }> = {
  buy: { label: 'Comprar', tone: 'up' },
  hold: { label: 'Mantener', tone: 'mint' },
  sell: { label: 'Vender', tone: 'down' },
  watch: { label: 'Vigilar', tone: 'warn' },
  none: { label: 'Info', tone: 'neutral' },
}
const IMPACT: Record<Signal['impact'], { label: string; tone: 'up' | 'down' | 'neutral' | 'warn' }> = {
  positive: { label: '▲ Al alza', tone: 'up' },
  negative: { label: '▼ A la baja', tone: 'down' },
  neutral: { label: 'Neutral', tone: 'neutral' },
  mixed: { label: 'Mixto', tone: 'warn' },
}
const CONF: Record<Signal['confidence'], string> = { low: 'confianza baja', medium: 'confianza media', high: 'confianza alta' }

export function AgentTab({
  data,
  onSignal,
}: {
  data: InvestmentData
  onSignal: (s: Signal, patch: { isRead?: boolean; isArchived?: boolean }) => void
}) {
  const [agent, setAgent] = useState<AgentKey | 'all'>('all')
  const [onlyUnread, setOnlyUnread] = useState(false)
  const names = useMemo(() => new Map(data.instruments.map((i) => [i.id, i.name])), [data.instruments])

  const lastByAgent = (key: AgentKey) => {
    const dates = [...data.reports.filter((r) => r.agent === key).map((r) => r.date), ...data.signals.filter((s) => s.agent === key).map((s) => s.date)]
    return dates.sort().pop() ?? null
  }
  const latestPortfolio = data.reports.find((r) => r.agent === 'portfolio') ?? null
  const latestMarket = data.reports.find((r) => r.agent === 'market') ?? null
  const signals = data.signals.filter((s) => (agent === 'all' || s.agent === agent) && (!onlyUnread || !s.isRead))
  const unread = data.signals.filter((s) => !s.isRead).length

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(Object.keys(AGENTS) as AgentKey[]).map((key) => {
          const last = lastByAgent(key)
          return (
            <div key={key} className="rounded-2xl bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-semibold" style={{ fontFamily: DISPLAY }}>{AGENTS[key].label}</p>
                <span className="text-[11px] text-[#5E636E]">{AGENTS[key].schedule}</span>
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-[#3A3F48]">{AGENTS[key].description}</p>
              <p className="mt-1.5 text-[11.5px] text-[#5E636E]">
                {last ? `Última vez: ${fmtDate(last, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Todavía no ha trabajado'}
              </p>
            </div>
          )
        })}
      </div>

      {latestPortfolio && <ReportCard report={latestPortfolio} />}
      {latestMarket && <ReportCard report={latestMarket} collapsed />}

      <Card id="senales">
        <CardTitle right={unread > 0 ? <Pill tone="ink">{unread} sin leer</Pill> : null}>Señales</CardTitle>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          <ToggleChip active={agent === 'all'} onClick={() => setAgent('all')}>Todas</ToggleChip>
          {(Object.keys(AGENTS) as AgentKey[]).map((key) => (
            <ToggleChip key={key} active={agent === key} onClick={() => setAgent(key)}>{AGENTS[key].label}</ToggleChip>
          ))}
          <ToggleChip active={onlyUnread} onClick={() => setOnlyUnread((v) => !v)}>Sin leer</ToggleChip>
        </div>
        {signals.length === 0 ? (
          <Empty>Sin señales todavía. Los agentes irán dejando aquí lo que encuentren.</Empty>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {signals.map((s) => (
              <SignalItem key={s.id} s={s} subject={s.instrumentId ? names.get(s.instrumentId) ?? s.subject : s.subject} onSignal={onSignal} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function SignalItem({
  s,
  subject,
  onSignal,
}: {
  s: Signal
  subject: string | null
  onSignal: (s: Signal, patch: { isRead?: boolean; isArchived?: boolean }) => void
}) {
  return (
    <li className={`rounded-xl border p-3 ${s.isRead ? 'border-[rgba(18,20,24,0.06)] bg-[#FAFAF8]' : 'border-[rgba(18,20,24,0.12)] bg-white'}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone={ACTION[s.action].tone}>{ACTION[s.action].label}</Pill>
        <Pill tone={IMPACT[s.impact].tone}>{IMPACT[s.impact].label}</Pill>
        {subject && <span className="text-[12px] font-semibold">{subject}</span>}
        <span className="ml-auto text-[11px] text-[#5E636E]">{fmtDate(s.date, { day: 'numeric', month: 'short' })}</span>
      </div>
      <p className="mt-1.5 text-[14px] font-semibold leading-snug">{s.title}</p>
      <p className="mt-1 whitespace-pre-line text-[13px] leading-snug text-[#3A3F48]">{s.summary}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#5E636E]">
        <span>{CONF[s.confidence]}</span>
        {s.horizon && <span>· {s.horizon}</span>}
        {s.urls
          .filter((u) => /^https?:\/\//i.test(u))
          .slice(0, 3)
          .map((u) => (
            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="underline">
              {hostOf(u)}
            </a>
          ))}
        <span className="ml-auto flex gap-3">
          <button type="button" className="font-medium underline" onClick={() => onSignal(s, { isRead: !s.isRead })}>
            {s.isRead ? 'Marcar sin leer' : 'Leída'}
          </button>
          <button type="button" className="font-medium underline" onClick={() => onSignal(s, { isArchived: true })}>
            Archivar
          </button>
        </span>
      </div>
    </li>
  )
}

function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return 'enlace'
  }
}

function ReportCard({ report, collapsed = false }: { report: Report; collapsed?: boolean }) {
  const [open, setOpen] = useState(!collapsed)
  return (
    <Card>
      <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <div>
          <p className="text-[11.5px] text-[#5E636E]">
            {AGENTS[report.agent].label} · {fmtDate(report.date)}
          </p>
          <h2 className="text-[17px] font-semibold" style={{ fontFamily: DISPLAY }}>{report.title}</h2>
        </div>
        <span className="text-[#5E636E]">{open ? '−' : '+'}</span>
      </button>
      {open && <Markdown text={report.body} />}
    </Card>
  )
}

/** Markdown mínimo: títulos (#), listas (- ) y negritas (**). Se pinta como texto, nunca como HTML. */
function Markdown({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="mt-3 flex flex-col gap-1.5 text-[13.5px] leading-relaxed text-[#2A2E36]">
      {lines.map((line, i) => {
        const t = line.trim()
        if (!t) return <div key={i} className="h-1" />
        if (t.startsWith('#')) {
          return (
            <h3 key={i} className="mt-2 text-[14.5px] font-semibold text-[#121418]" style={{ fontFamily: DISPLAY }}>
              {t.replace(/^#+\s*/, '')}
            </h3>
          )
        }
        if (/^[-*]\s/.test(t)) {
          return (
            <p key={i} className="flex gap-2 pl-1">
              <span aria-hidden>•</span>
              <span>{bold(t.replace(/^[-*]\s/, ''))}</span>
            </p>
          )
        }
        return <p key={i}>{bold(t)}</p>
      })}
    </div>
  )
}

function bold(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
  )
}
