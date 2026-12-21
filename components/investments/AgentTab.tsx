'use client'

import { useState } from 'react'
import type { AgentKey, InvestmentData, Report, Topic } from '@/lib/investments/types'
import { AGENTS, taskUrl } from '@/lib/investments/agents'
import { Card, CardTitle, DISPLAY, Empty, ToggleChip, fmtDate } from './ui'
import { ClaudeLink, SignalDeck, SignalListItem, type SignalActions } from './SignalDeck'
import { Markdown } from './SignalText'

export type { SignalActions, SignalPatch } from './SignalDeck'

/** Sin `actions` (inversiones de otra persona) todo es solo para leer. */
export function AgentTab({ data, actions }: { data: InvestmentData; actions: SignalActions | null }) {
  const latestPortfolio = data.reports.find((r) => r.agent === 'portfolio') ?? null
  const latestMarket = data.reports.find((r) => r.agent === 'market') ?? null
  const olderReports = data.reports.filter((r) => r.id !== latestPortfolio?.id && r.id !== latestMarket?.id)

  return (
    <div className="flex flex-col gap-8">
      <SignalDeck data={data} actions={actions} />

      {(latestPortfolio || latestMarket || olderReports.length > 0) && (
        <div className="flex flex-col gap-3">
          <h2 className="px-1 text-[24px] font-semibold leading-tight text-[#121418]" style={{ fontFamily: DISPLAY }}>
            Informes
          </h2>
          {latestPortfolio && <ReportCard report={latestPortfolio} collapsed />}
          {latestMarket && <ReportCard report={latestMarket} collapsed />}
          {olderReports.length > 0 && <OlderReports reports={olderReports} />}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <TopicsSection data={data} actions={actions} />
        {actions && <AgentsCard data={data} />}
      </div>
    </div>
  )
}

function AgentsCard({ data }: { data: InvestmentData }) {
  const lastByAgent = (key: AgentKey) => {
    const dates = [...data.reports.filter((r) => r.agent === key).map((r) => r.date), ...data.signals.filter((s) => s.agent === key).map((s) => s.date)]
    return dates.sort().pop() ?? null
  }
  return (
    <Card>
      <CardTitle>Agentes</CardTitle>
      <ul className="flex flex-col divide-y divide-[rgba(18,20,24,0.07)]">
        {(Object.keys(AGENTS) as AgentKey[]).map((key) => {
          const last = lastByAgent(key)
          return (
            <li key={key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0" title={AGENTS[key].description}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold">{AGENTS[key].label}</p>
                <p className="truncate text-[11.5px] text-[#5E636E]">
                  {AGENTS[key].schedule} ·{' '}
                  {last ? `última ${fmtDate(last, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'aún no ha trabajado'}
                </p>
              </div>
              <a
                href={taskUrl(AGENTS[key].taskId)}
                target="_blank"
                rel="noopener noreferrer"
                title="Abre la tarea en Claude: pulsa «Run now» para lanzarla"
                className="shrink-0 rounded-full border border-[rgba(18,20,24,0.14)] px-3 py-1.5 text-[12px] font-semibold text-[#0E1A2E]"
              >
                ▶ Lanzar
              </a>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function reportPrompt(r: Report) {
  return [
    `Este es el informe «${r.title}» que ha escrito mi agente de inversiones (${AGENTS[r.agent].label}, ${r.date.slice(0, 10)}). Quiero comentarlo contigo y profundizar en lo que dice.`,
    '',
    r.body,
  ].join('\n')
}

const PAGE = 5

function OlderReports({ reports }: { reports: Report[] }) {
  const [agent, setAgent] = useState<AgentKey | 'all'>('all')
  const [page, setPage] = useState(0)
  const list = reports.filter((r) => agent === 'all' || r.agent === agent)
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const current = Math.min(page, pages - 1)
  const shown = list.slice(current * PAGE, current * PAGE + PAGE)
  const agentsWith = (Object.keys(AGENTS) as AgentKey[]).filter((k) => reports.some((r) => r.agent === k))
  return (
    <Card>
      <CardTitle right={<span className="text-[12px] text-[#5E636E]">{list.length} informes</span>}>Informes anteriores</CardTitle>
      {agentsWith.length > 1 && (
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          <ToggleChip
            active={agent === 'all'}
            onClick={() => {
              setAgent('all')
              setPage(0)
            }}
          >
            Todos
          </ToggleChip>
          {agentsWith.map((k) => (
            <ToggleChip
              key={k}
              active={agent === k}
              onClick={() => {
                setAgent(k)
                setPage(0)
              }}
            >
              {AGENTS[k].label}
            </ToggleChip>
          ))}
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {shown.map((r) => (
          <li key={r.id}>
            <ReportCard report={r} collapsed nested />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-between text-[12.5px]">
          <button
            type="button"
            className="rounded-full px-3 py-1.5 font-medium disabled:opacity-40"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            ← Más recientes
          </button>
          <span className="text-[#5E636E]">
            Página {current + 1} de {pages}
          </span>
          <button
            type="button"
            className="rounded-full px-3 py-1.5 font-medium disabled:opacity-40"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Más antiguos →
          </button>
        </div>
      )}
    </Card>
  )
}

type Section = { title: string | null; body: string }

/** Parte el informe por sus títulos # y ## para pintar cada apartado como un bloque. */
function sections(body: string): Section[] {
  const out: Section[] = []
  let current: Section = { title: null, body: '' }
  for (const line of body.split('\n')) {
    const m = line.trim().match(/^#{1,2}\s+(.*)$/)
    if (m) {
      if (current.title || current.body.trim()) out.push(current)
      current = { title: m[1].replace(/\*\*/g, ''), body: '' }
    } else current.body += `${line}\n`
  }
  if (current.title || current.body.trim()) out.push(current)
  return out
}

const isSummary = (t: string | null) => !t || /resumen|30 segundos|en breve|lo esencial/i.test(t)

function ReportBody({ body, preview = false }: { body: string; preview?: boolean }) {
  const all = sections(body)
  const first = all.length > 0 && isSummary(all[0].title) ? all[0] : null
  const rest = first ? all.slice(1) : all
  if (preview) {
    const show = first ?? rest[0]
    if (!show) return null
    return (
      <div className="mt-3 rounded-2xl bg-[#F4F6F9] px-4 py-3">
        <Markdown text={show.body} size="sm" />
      </div>
    )
  }
  return (
    <div className="mt-4 flex flex-col gap-3">
      {first && (
        <div className="rounded-2xl bg-[#0E1A2E] px-5 py-4 sm:px-6">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8EC5FF]">{first.title ?? 'Resumen'}</p>
          <Markdown text={first.body} size="md" dark />
        </div>
      )}
      <div className="gap-3 lg:columns-2 2xl:columns-3 [&>section]:mb-3 [&>section]:break-inside-avoid">
        {rest.map((sec, i) => (
          <section key={i} className="rounded-2xl border border-[rgba(18,20,24,0.08)] bg-white px-4 py-3.5">
            {sec.title && (
              <h3 className="mb-1 text-[16px] font-semibold text-[#121418]" style={{ fontFamily: DISPLAY }}>
                {sec.title}
              </h3>
            )}
            <Markdown text={sec.body} size="sm" />
          </section>
        ))}
      </div>
    </div>
  )
}

function ReportCard({ report, collapsed = false, nested = false }: { report: Report; collapsed?: boolean; nested?: boolean }) {
  const [open, setOpen] = useState(!collapsed)
  const Wrap = nested ? NestedBox : Card
  return (
    <Wrap>
      <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <div className="min-w-0">
          <p className="text-[11.5px] text-[#5E636E]">
            {AGENTS[report.agent].label} · {fmtDate(report.date)}
          </p>
          <h2 className={nested ? 'text-[14.5px] font-semibold' : 'text-[19px] font-semibold leading-snug'} style={{ fontFamily: DISPLAY }}>
            {report.title}
          </h2>
        </div>
        <span className="shrink-0 rounded-full border border-[rgba(18,20,24,0.14)] px-3 py-1.5 text-[12px] font-medium text-[#3A3F48]">{open ? 'Cerrar' : 'Leer'}</span>
      </button>
      {open ? (
        <>
          <ReportBody body={report.body} />
          <p className="mt-4 text-[12.5px]">
            <ClaudeLink prompt={reportPrompt(report)} label="Comentar este informe con Claude ↗" />
          </p>
        </>
      ) : (
        !nested && <ReportBody body={report.body} preview />
      )}
    </Wrap>
  )
}

function NestedBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-[rgba(18,20,24,0.08)] bg-[#FAFAF8] p-3">{children}</div>
}

/** Señales que cuelgan de un tema: las que los agentes ligaron y la de origen. */
function topicSignals(data: InvestmentData, t: Topic) {
  return data.signals.filter((s) => s.topicId === t.id || s.id === t.originSignalId)
}

function TopicsSection({ data, actions }: { data: InvestmentData; actions: SignalActions | null }) {
  const [showClosed, setShowClosed] = useState(false)
  const following = data.topics.filter((t) => t.status === 'following')
  const closed = data.topics.filter((t) => t.status === 'closed')
  const list = showClosed ? closed : following
  if (data.topics.length === 0) {
    if (!actions) return null
    return (
      <div id="seguidos" className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12.5px] text-[#5E636E]">
        <span className="text-[16px] text-[#E3A33B]">☆</span>
        <span>
          <strong className="text-[#121418]">Seguidos:</strong> pulsa «Seguir el tema» en una señal para que los agentes sigan investigando ese tema.
        </span>
      </div>
    )
  }
  return (
    <Card id="seguidos">
      <CardTitle right={<span className="text-[12px] text-[#5E636E]">{following.length} siguiendo</span>}>Seguidos</CardTitle>
      {closed.length > 0 && (
        <div className="mb-3 flex gap-2">
          <ToggleChip active={!showClosed} onClick={() => setShowClosed(false)}>
            Siguiendo
          </ToggleChip>
          <ToggleChip active={showClosed} onClick={() => setShowClosed(true)}>
            Dejados de seguir ({closed.length})
          </ToggleChip>
        </div>
      )}
      {list.length === 0 ? (
        <Empty>{showClosed ? 'Ningún tema dejado de seguir.' : 'Ningún tema en seguimiento ahora mismo.'}</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {list.map((t) => (
            <TopicItem key={t.id} t={t} data={data} actions={actions} />
          ))}
        </ul>
      )}
    </Card>
  )
}

function TopicItem({ t, data, actions }: { t: Topic; data: InvestmentData; actions: SignalActions | null }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(t.title)
  const [note, setNote] = useState(t.note ?? '')
  const signals = topicSignals(data, t)
  const inst = t.instrumentId ? data.instruments.find((i) => i.id === t.instrumentId) : undefined
  const prompt = [
    `Estoy siguiendo este tema de inversión: «${t.title}».`,
    t.note ? `Lo que me interesa: ${t.note}` : null,
    inst ? `Relacionado con: ${inst.name}${inst.isWatchlist ? '' : ' (lo tengo en cartera)'}` : null,
    t.lastUpdate ? `Última novedad del agente: ${t.lastUpdate}` : null,
    '',
    'Señales guardadas:',
    ...signals.map((s) => `- ${s.date.slice(0, 10)} · ${s.title}: ${s.summary}${s.urls.length ? ` (fuentes: ${s.urls.join(', ')})` : ''}`),
    '',
    'Ayúdame a ver cómo ha evolucionado y qué haría sentido hacer.',
  ]
    .filter((l) => l !== null)
    .join('\n')
  return (
    <li className="rounded-xl border border-[rgba(18,20,24,0.1)] bg-white px-3 py-2">
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-start justify-between gap-3 text-left"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold leading-snug">
              {t.status === 'following' ? <span className="text-[#E3A33B]">★ </span> : ''}
              {t.title}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#5E636E]">
              {inst ? `${inst.name} · ` : ''}
              {signals.length} {signals.length === 1 ? 'señal' : 'señales'} · desde {fmtDate(t.created, { day: 'numeric', month: 'short' })}
              {t.lastChecked ? ` · revisado ${fmtDate(t.lastChecked, { day: 'numeric', month: 'short' })}` : ''}
            </p>
            {t.lastUpdate && <p className="mt-0.5 line-clamp-1 text-[12px] leading-snug text-[#3A3F48]">Última novedad: {t.lastUpdate}</p>}
          </div>
          <span className="text-[#5E636E]">{open ? '−' : '+'}</span>
        </button>
        {!actions ? null : t.status === 'following' ? (
          <button
            type="button"
            onClick={() => actions.onTopic(t, { status: 'closed' })}
            aria-label="Dejar de seguir"
            title="Dejar de seguir"
            className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5E636E] hover:bg-[#F7F7F5] hover:text-[#C4553F]"
          >
            <svg
              className="h-[18px] w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => actions.onTopic(t, { status: 'following' })}
            aria-label="Volver a seguir"
            title="Volver a seguir"
            className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[18px] text-[#A6AAB2] hover:text-[#E3A33B]"
          >
            ☆
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 flex flex-col gap-2.5">
          {editing && actions ? (
            <div className="flex flex-col gap-2 rounded-xl bg-[#F7F7F5] p-3">
              <input
                className="h-10 rounded-lg border border-[rgba(18,20,24,0.14)] bg-white px-3 text-[13.5px]"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Título del tema"
              />
              <textarea
                className="min-h-[70px] rounded-lg border border-[rgba(18,20,24,0.14)] bg-white px-3 py-2 text-[13px]"
                placeholder="Qué te interesa de este tema (los agentes lo leen)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                aria-label="Nota"
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  className="h-9 rounded-full bg-[#121418] px-4 text-[12.5px] font-semibold text-white"
                  onClick={() => {
                    actions.onTopic(t, {
                      title: title.trim() || t.title,
                      note: note.trim() || null,
                    })
                    setEditing(false)
                  }}
                >
                  Guardar
                </button>
                <button type="button" className="text-[12.5px] underline" onClick={() => setEditing(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            t.note && <p className="rounded-xl bg-[#F7F7F5] p-3 text-[12.5px] text-[#3A3F48]">Lo que me interesa: {t.note}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
            <ClaudeLink prompt={prompt} label="Hablar del tema con Claude ↗" />
            {!editing && actions && (
              <button type="button" className="font-medium underline" onClick={() => setEditing(true)}>
                Editar título y nota
              </button>
            )}
          </div>
          {signals.length === 0 ? (
            <Empty>Todavía no hay señales de este tema.</Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {signals.map((s) => (
                <SignalListItem key={s.id} s={s} data={data} actions={actions} hideFollow />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

/** Todas las señales guardadas de una inversión concreta, con sus temas. */
export function InstrumentSignals({ instrumentId, data, actions }: { instrumentId: string; data: InvestmentData; actions: SignalActions | null }) {
  const signals = data.signals.filter((s) => s.instrumentId === instrumentId)
  const topics = data.topics.filter((t) => t.instrumentId === instrumentId && t.status === 'following')
  return (
    <div className="flex flex-col gap-3">
      {topics.length > 0 && <p className="text-[12.5px] text-[#3A3F48]">Siguiendo: {topics.map((t) => t.title).join(' · ')}</p>}
      {signals.length === 0 ? (
        <Empty>Los agentes aún no han guardado señales de esta inversión.</Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {signals.map((s) => (
            <SignalListItem key={s.id} s={s} data={data} actions={actions} />
          ))}
        </ul>
      )}
    </div>
  )
}
