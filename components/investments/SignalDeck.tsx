'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion'
import type { AgentKey, InvestmentData, Signal, Topic } from '@/lib/investments/types'
import { AGENTS } from '@/lib/investments/agents'
import { DISPLAY, Empty, fmtDate } from './ui'
import { SignalText } from './SignalText'

export type SignalPatch = { isRead?: boolean; isArchived?: boolean; isFavorite?: boolean }
export type SignalActions = {
  onSignal: (s: Signal, patch: SignalPatch) => void
  onFollow: (s: Signal, subject: string | null) => void
  onTopic: (
    t: Topic,
    patch: {
      title?: string
      note?: string | null
      status?: 'following' | 'closed'
    },
  ) => void
}

type Tone = 'up' | 'down' | 'mint' | 'warn' | 'neutral'
const TONE: Record<Tone, string> = {
  up: 'bg-[rgba(31,157,107,0.12)] text-[#16774F]',
  down: 'bg-[rgba(196,85,63,0.09)] text-[#A3442F]',
  mint: 'bg-[rgba(144,235,214,0.45)] text-[#0F5546]',
  warn: 'bg-[rgba(230,160,30,0.16)] text-[#8A5A00]',
  neutral: 'bg-[rgba(18,20,24,0.06)] text-[#3A3F48]',
}

export const ACTION: Record<Signal['action'], { label: string; tone: Tone }> = {
  buy: { label: 'Comprar', tone: 'up' },
  hold: { label: 'Mantener', tone: 'mint' },
  sell: { label: 'Vender', tone: 'down' },
  watch: { label: 'Vigilar', tone: 'warn' },
  none: { label: 'Para saber', tone: 'neutral' },
}
export const IMPACT: Record<Signal['impact'], { label: string; tone: Tone; icon: string }> = {
  positive: { label: 'Al alza', tone: 'up', icon: '▲' },
  negative: { label: 'A la baja', tone: 'down', icon: '▼' },
  neutral: { label: 'Neutral', tone: 'neutral', icon: '●' },
  mixed: { label: 'Mixto', tone: 'warn', icon: '◆' },
}
export const CONF: Record<Signal['confidence'], { label: string; dots: number }> = {
  low: { label: 'Confianza baja', dots: 1 },
  medium: { label: 'Confianza media', dots: 2 },
  high: { label: 'Confianza alta', dots: 3 },
}
// Color de acento de cada agente: una franja fina arriba de la tarjeta para saber de un vistazo de dónde viene.
const AGENT_COLOR: Record<AgentKey, string> = {
  portfolio: '#0E1A2E',
  holdings: '#8EC5FF',
  opportunities: '#90EBD6',
  market: '#E3A33B',
}

const CLAUDE_MAX = 6000

/** Abre un chat nuevo en Claude con el contexto ya escrito, para seguir el análisis desde ahí. */
export function ClaudeLink({ prompt, label = 'Hablarlo con Claude ↗', className }: { prompt: string; label?: string; className?: string }) {
  const q = prompt.length > CLAUDE_MAX ? `${prompt.slice(0, CLAUDE_MAX)}\n[…recortado]` : prompt
  return (
    <a
      href={`https://claude.ai/new?q=${encodeURIComponent(q)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={className ?? 'font-semibold text-[#0E1A2E] underline decoration-[#8EC5FF] decoration-2 underline-offset-2'}
    >
      {label}
    </a>
  )
}

function signalPrompt(s: Signal, subject: string | null, held: boolean, thesis: string | null) {
  const lines = [
    'Quiero profundizar en esta señal que ha encontrado mi agente de inversiones. Ayúdame a entenderla, contrasta las fuentes y dime qué haría sentido hacer.',
    '',
    `Señal: ${s.title}`,
    `Fecha: ${s.date.slice(0, 10)} · Agente: ${AGENTS[s.agent].label}`,
    subject ? `Sobre: ${subject}${held ? ' (la tengo en cartera)' : ''}` : null,
    `Impacto: ${IMPACT[s.impact].label} · Acción sugerida: ${ACTION[s.action].label} · ${CONF[s.confidence].label.toLowerCase()}${s.horizon ? ` · horizonte: ${s.horizon}` : ''}`,
    '',
    'Resumen del agente:',
    s.summary,
    thesis ? `\nMi tesis para esta posición: ${thesis}` : null,
    s.urls.length ? `\nFuentes:\n${s.urls.map((u) => `- ${u}`).join('\n')}` : null,
  ]
  return lines.filter((l) => l !== null).join('\n')
}

export function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return 'enlace'
  }
}

/** «hoy», «ayer», «hace 3 días» o la fecha. */
function when(d: string) {
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(new Date()) - day(new Date(d))) / 86_400_000)
  if (diff <= 0) return 'Hoy'
  if (diff === 1) return 'Ayer'
  if (diff < 7) return `Hace ${diff} días`
  return fmtDate(d, { day: 'numeric', month: 'short' })
}

function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold ${TONE[tone]}`}>{children}</span>
}

function context(s: Signal, data: InvestmentData) {
  const inst = s.instrumentId ? data.instruments.find((i) => i.id === s.instrumentId) : undefined
  const subject = inst?.name ?? s.subject
  const held = Boolean(inst && !inst.isWatchlist)
  const thesis = s.instrumentId ? (data.theses.find((t) => t.instrumentId === s.instrumentId)?.thesis ?? null) : null
  const topic = s.topicId ? (data.topics.find((t) => t.id === s.topicId) ?? null) : null
  return { subject, held, thesis, topic }
}

/** Contenido de una señal, como tarjeta de lectura. */
export function SignalCard({
  s,
  data,
  actions,
  size = 'md',
  footer,
  hideFollow = false,
}: {
  s: Signal
  data: InvestmentData
  /** null: señales de otra persona, solo para leer. */
  actions: SignalActions | null
  size?: 'md' | 'sm'
  footer?: ReactNode
  hideFollow?: boolean
}) {
  const { subject, held, thesis, topic } = context(s, data)
  const following = topic?.status === 'following'
  const [showThesis, setShowThesis] = useState(false)
  const urls = s.urls.filter((u) => /^https?:\/\//i.test(u))
  const conf = CONF[s.confidence]
  return (
    <article className="relative overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(18,20,24,0.05),0_8px_24px_rgba(18,20,24,0.06)]">
      <div className="h-1" style={{ background: AGENT_COLOR[s.agent] }} />
      <div className={size === 'md' ? 'px-5 pb-5 pt-4 sm:px-7 sm:pb-7 sm:pt-5' : 'px-4 pb-4 pt-3'}>
        <div className="flex items-center gap-2 text-[12px] text-[#5E636E]">
          <span className="truncate font-medium">{AGENTS[s.agent].label}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{when(s.date)}</span>
          {s.isFavorite && (
            <span className="ml-auto shrink-0 text-[15px] text-[#E3A33B]" aria-label="Favorita">
              ★
            </span>
          )}
        </div>

        {subject && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-[#0E1A2E] px-2.5 py-1 text-[12px] font-semibold text-white">{subject}</span>
            {held && <span className="rounded-full border border-[rgba(18,20,24,0.14)] px-2 py-0.5 text-[11px] font-medium text-[#3A3F48]">En cartera</span>}
          </div>
        )}

        <h3
          className={`${size === 'md' ? 'mt-3 text-[21px] sm:text-[23px]' : 'mt-2 text-[16.5px]'} font-semibold leading-[1.22] tracking-[-0.01em] text-[#121418]`}
          style={{ fontFamily: DISPLAY }}
        >
          {s.title}
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge tone={IMPACT[s.impact].tone}>
            <span aria-hidden className="text-[9px]">
              {IMPACT[s.impact].icon}
            </span>
            {IMPACT[s.impact].label}
          </Badge>
          <Badge tone={ACTION[s.action].tone}>{ACTION[s.action].label}</Badge>
          <span className="inline-flex items-center gap-1.5 px-1 text-[12px] text-[#5E636E]" title={conf.label}>
            <span className="flex gap-0.5" aria-hidden>
              {[1, 2, 3].map((n) => (
                <span key={n} className={`h-1.5 w-1.5 rounded-full ${n <= conf.dots ? 'bg-[#121418]' : 'bg-[rgba(18,20,24,0.15)]'}`} />
              ))}
            </span>
            {conf.label}
          </span>
        </div>

        {s.horizon && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-[#5E636E]">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            Horizonte: <span className="font-medium text-[#3A3F48]">{s.horizon}</span>
          </p>
        )}

        <div className="my-4 h-px bg-[rgba(18,20,24,0.07)]" />

        <SignalText text={s.summary} size={size} />

        {thesis && (
          <div className="mt-4 rounded-2xl bg-[#F4F6F9] px-3.5 py-3 text-[13px] leading-snug text-[#3A3F48]">
            <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setShowThesis((v) => !v)} aria-expanded={showThesis}>
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5E636E]">{actions ? 'Tu tesis' : 'Tesis'}</span>
              <span className="text-[#5E636E]">{showThesis ? '−' : '+'}</span>
            </button>
            <p className={`mt-1 ${showThesis ? '' : 'line-clamp-2'}`}>{thesis}</p>
          </div>
        )}

        {urls.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5E636E]">Fuentes</p>
            <div className="flex flex-wrap gap-1.5">
              {urls.slice(0, 5).map((u) => (
                <a
                  key={u}
                  href={u}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-[rgba(18,20,24,0.12)] px-2.5 py-1 text-[12px] text-[#3A3F48] hover:bg-[#F7F7F5]"
                >
                  {hostOf(u)} <span aria-hidden>↗</span>
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ClaudeLink
            prompt={signalPrompt(s, subject, held, thesis)}
            label="Hablarlo con Claude ↗"
            className="inline-flex h-9 items-center rounded-full bg-[#0E1A2E] px-3.5 text-[12.5px] font-semibold text-white"
          />
          {actions && !hideFollow && (
            <button
              type="button"
              onClick={() => (following && topic ? actions.onTopic(topic, { status: 'closed' }) : actions.onFollow(s, subject))}
              aria-pressed={following}
              title="Los agentes seguirán investigando este tema"
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-medium ${
                following ? 'border-[#8EC5FF] bg-[rgba(142,197,255,0.18)] text-[#0E1A2E]' : 'border-[rgba(18,20,24,0.14)] text-[#3A3F48]'
              }`}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              </svg>
              {following ? 'Siguiendo el tema' : 'Seguir el tema'}
            </button>
          )}
        </div>
        {footer}
      </div>
    </article>
  )
}

/** Fila de acciones para las señales que se ven en lista (leídas, favoritas, de un tema…). */
function ListFooter({ s, actions }: { s: Signal; actions: SignalActions }) {
  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-[#3A3F48] hover:bg-[#F4F6F9]'
  return (
    <div className="-mx-1 mt-3 flex flex-wrap items-center gap-1 border-t border-[rgba(18,20,24,0.07)] pt-2">
      <button type="button" className={btn} onClick={() => actions.onSignal(s, { isFavorite: !s.isFavorite })} aria-pressed={s.isFavorite}>
        <span className={s.isFavorite ? 'text-[#E3A33B]' : ''}>{s.isFavorite ? '★' : '☆'}</span>
        Favorita
      </button>
      <button type="button" className={btn} onClick={() => actions.onSignal(s, { isRead: !s.isRead })}>
        {s.isRead ? '↺ Por leer' : '✓ Leída'}
      </button>
      <button type="button" className={`${btn} ml-auto`} onClick={() => actions.onSignal(s, { isArchived: true, isFavorite: false })}>
        Archivar
      </button>
    </div>
  )
}

/** Señal en una lista, con sus botones debajo. */
export function SignalListItem({ s, data, actions, hideFollow }: { s: Signal; data: InvestmentData; actions: SignalActions | null; hideFollow?: boolean }) {
  return (
    <li>
      <SignalCard s={s} data={data} actions={actions} size="sm" hideFollow={hideFollow} footer={actions && <ListFooter s={s} actions={actions} />} />
    </li>
  )
}

type View = 'pending' | 'favorites' | 'read'
type Verdict = 'read' | 'archive' | 'favorite' | 'later'
type Done = { signal: Signal; verdict: Verdict }

const VERDICT_PATCH: Record<Verdict, SignalPatch> = {
  read: { isRead: true },
  archive: { isRead: true, isArchived: true },
  favorite: { isRead: true, isFavorite: true },
  later: {},
}
const VERDICT_TEXT: Record<Verdict, string> = {
  read: 'Marcada como leída',
  archive: 'Archivada',
  favorite: 'Guardada en favoritas',
  later: 'Sigue sin leer: la verás al final',
}
const LATER_KEY = 'mybrain-inv-signals-later'

/**
 * Sección de lectura: las señales sin leer salen de una en una, como un mazo de tarjetas.
 * Deslizar a la derecha = leída, a la izquierda = no me interesa (se archiva), estrella = favorita.
 */
export function SignalDeck({ data, actions }: { data: InvestmentData; actions: SignalActions | null }) {
  const [view, setView] = useState<View>('pending')
  const [agent, setAgent] = useState<AgentKey | 'all'>('all')
  const [last, setLast] = useState<Done | null>(null)
  const byAgent = (s: Signal) => agent === 'all' || s.agent === agent
  const pending = useMemo(() => data.signals.filter((s) => !s.isRead), [data.signals])
  const favorites = useMemo(() => data.signals.filter((s) => s.isFavorite), [data.signals])
  const read = useMemo(() => data.signals.filter((s) => s.isRead && !s.isFavorite), [data.signals])
  // «Más tarde»: la señal sigue sin leer y pasa al final del mazo (se recuerda en este dispositivo).
  const [later, setLater] = useState<string[]>([])
  useEffect(() => {
    try {
      setLater(JSON.parse(localStorage.getItem(LATER_KEY) ?? '[]'))
    } catch {
      setLater([])
    }
  }, [])
  const saveLater = (next: string[]) => {
    setLater(next)
    try {
      localStorage.setItem(LATER_KEY, JSON.stringify(next))
    } catch {
      // sin almacenamiento local: solo dura esta visita
    }
  }
  const deck = useMemo(() => {
    const list = pending.filter(byAgent)
    const rank = (s: Signal) => later.indexOf(s.id)
    return [...list.filter((s) => rank(s) < 0), ...list.filter((s) => rank(s) >= 0).sort((a, b) => rank(a) - rank(b))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, agent, later])
  const list = (view === 'pending' ? pending : view === 'favorites' ? favorites : read).filter(byAgent)
  const agentsWith = (Object.keys(AGENTS) as AgentKey[]).filter((k) => (view === 'pending' ? pending : view === 'favorites' ? favorites : read).some((s) => s.agent === k))

  // Total de la sesión de lectura, para el «3 de 8».
  const [sessionTotal, setSessionTotal] = useState(deck.length)
  useEffect(() => {
    setSessionTotal((t) => Math.max(t, deck.length))
  }, [deck.length])
  useEffect(() => {
    setSessionTotal(deck.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent])

  const decide = (s: Signal, verdict: Verdict) => {
    if (!actions) return
    if (verdict === 'later') saveLater([...later.filter((id) => id !== s.id), s.id])
    else {
      actions.onSignal(s, VERDICT_PATCH[verdict])
      if (later.includes(s.id)) saveLater(later.filter((id) => id !== s.id))
    }
    setLast({ signal: s, verdict })
  }
  const undo = () => {
    if (!last || !actions) return
    if (last.verdict === 'later') saveLater(later.filter((id) => id !== last.signal.id))
    else actions.onSignal(last.signal, { isRead: false, isArchived: false, isFavorite: last.signal.isFavorite })
    setLast(null)
  }
  useEffect(() => {
    if (!last) return
    const t = setTimeout(() => setLast(null), 6000)
    return () => clearTimeout(t)
  }, [last])

  const tabs: { key: View; label: string; n: number }[] = [
    { key: 'pending', label: 'Por leer', n: pending.length },
    { key: 'favorites', label: 'Favoritas', n: favorites.length },
    { key: 'read', label: 'Leídas', n: read.length },
  ]

  return (
    <section id="senales" className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="px-1">
          <h2 className="text-[24px] font-semibold leading-tight text-[#121418]" style={{ fontFamily: DISPLAY }}>
            Señales
          </h2>
          <p className="text-[12.5px] text-[#5E636E]">{actions ? 'Lo que han encontrado los agentes, de una en una.' : 'Lo que han encontrado los agentes.'}</p>
        </div>

      <div className="grid grid-cols-3 gap-1 rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(18,20,24,0.04)] lg:w-[440px]" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={view === t.key}
            onClick={() => setView(t.key)}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-full text-[13.5px] transition-colors ${
              view === t.key ? 'bg-[#0E1A2E] font-semibold text-white' : 'text-[#3A3F48]'
            }`}
          >
            {t.key === 'favorites' && <span className={view === t.key ? 'text-[#E3A33B]' : 'text-[#A6AAB2]'}>★</span>}
            {t.label}
            {t.n > 0 && (
              <span className={`rounded-full px-1.5 text-[11px] font-bold ${view === t.key ? 'bg-[#8EC5FF] text-[#0E1A2E]' : 'bg-[rgba(18,20,24,0.07)] text-[#3A3F48]'}`}>{t.n}</span>
            )}
          </button>
        ))}
      </div>
      </div>

      {agentsWith.length > 1 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <AgentChip active={agent === 'all'} onClick={() => setAgent('all')}>
            Todos
          </AgentChip>
          {agentsWith.map((k) => (
            <AgentChip key={k} active={agent === k} onClick={() => setAgent(k)} color={AGENT_COLOR[k]}>
              {AGENTS[k].label}
            </AgentChip>
          ))}
        </div>
      )}

      {view === 'pending' && actions ? (
        deck.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-[22px] bg-white px-6 py-12 text-center">
            <span className="text-[34px]" aria-hidden>
              ✓
            </span>
            <p className="text-[17px] font-semibold" style={{ fontFamily: DISPLAY }}>
              Estás al día
            </p>
            <p className="max-w-xs text-[13px] text-[#5E636E]">No quedan señales por leer. Los agentes irán dejando aquí lo nuevo.</p>
            {favorites.length > 0 && (
              <button type="button" className="mt-2 text-[13px] font-semibold underline" onClick={() => setView('favorites')}>
                Ver tus {favorites.length} favoritas
              </button>
            )}
          </div>
        ) : (
          <Deck deck={deck} total={Math.max(sessionTotal, deck.length)} data={data} actions={actions} onDecide={decide} />
        )
      ) : list.length === 0 ? (
        <Empty>{!actions ? 'No hay señales aquí.' : view === 'favorites' ? 'Aún no tienes favoritas. Pulsa la estrella de una señal para guardarla aquí.' : 'Aún no has leído ninguna señal.'}</Empty>
      ) : (
        <ul className="gap-4 lg:columns-2 2xl:columns-3 [&>li]:mb-4 [&>li]:break-inside-avoid">
          {list.map((s) => (
            <SignalListItem key={s.id} s={s} data={data} actions={actions} />
          ))}
        </ul>
      )}

      <div className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4" style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom))' }}>
        <AnimatePresence>
          {last && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="pointer-events-auto flex items-center gap-4 rounded-full bg-[#121418] py-2.5 pl-5 pr-2 text-[13px] text-white shadow-xl"
              role="status"
            >
              <span className="whitespace-nowrap">{VERDICT_TEXT[last.verdict]}</span>
              <button type="button" onClick={undo} className="rounded-full bg-white/10 px-3 py-1.5 font-semibold text-[#8EC5FF]">
                Deshacer
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}

function AgentChip({ active, onClick, children, color }: { active: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] ${
        active ? 'bg-[#121418] font-semibold text-white' : 'bg-white text-[#3A3F48]'
      }`}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  )
}

const SWIPE = 110

function Deck({
  deck,
  total,
  data,
  actions,
  onDecide,
}: {
  deck: Signal[]
  total: number
  data: InvestmentData
  actions: SignalActions
  onDecide: (s: Signal, v: Verdict) => void
}) {
  // Desde la cola (ordenador) se puede elegir cuál leer ahora.
  const [frontId, setFrontId] = useState<string | null>(null)
  const ordered = useMemo(() => {
    const front = frontId ? deck.find((x) => x.id === frontId) : undefined
    return front ? [front, ...deck.filter((x) => x.id !== front.id)] : deck
  }, [deck, frontId])
  const top = ordered[0]
  const [round, setRound] = useState(0)
  // Al pasar a la siguiente, si te habías bajado leyendo, vuelve al principio de la tarjeta.
  const topRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (round === 0) return
    const el = topRef.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [round])
  const handleDecide = (sig: Signal, v: Verdict) => {
    setFrontId(null)
    setRound((r) => r + 1)
    onDecide(sig, v)
  }
  const position = Math.min(total, total - deck.length + 1)
  const fling = useRef<((v: Verdict) => void) | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.key === 'ArrowRight') fling.current?.('read')
      else if (e.key === 'ArrowLeft') fling.current?.('archive')
      else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'f') fling.current?.('favorite')
      else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'l') fling.current?.('later')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_380px]">
    <div className="flex min-w-0 scroll-mt-4 flex-col gap-3" ref={topRef}>
      <div className="flex items-center gap-3 px-1 text-[12px] text-[#5E636E]">
        <span className="shrink-0 font-medium">
          {position} de {total}
        </span>
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-[rgba(18,20,24,0.08)]">
          <span className="block h-full rounded-full bg-[#0E1A2E] transition-[width] duration-300" style={{ width: `${(position / Math.max(1, total)) * 100}%` }} />
        </span>
      </div>

      <div className="relative">
        {/* Cartas de detrás: solo asoman por abajo, para que se note que es un mazo */}
        {deck.length > 2 && <div aria-hidden className="absolute inset-x-6 -bottom-4 top-4 rounded-[22px] bg-white/50" />}
        {deck.length > 1 && <div aria-hidden className="absolute inset-x-3 -bottom-2 top-2 rounded-[22px] bg-white/80 shadow-[0_1px_2px_rgba(18,20,24,0.05)]" />}
        <SwipeCard key={`${top.id}-${round}`} s={top} data={data} actions={actions} onDecide={handleDecide} flingRef={fling} />
      </div>

      <div className="mt-4 flex items-center justify-center gap-4 sm:gap-5">
        <RoundButton label="No me interesa" hint="Archivar" onClick={() => fling.current?.('archive')}>
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </RoundButton>
        <RoundButton label="Dejar sin leer para más tarde" hint="Más tarde" onClick={() => fling.current?.('later')}>
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </svg>
        </RoundButton>
        <RoundButton label="Guardar en favoritas" hint="Favorita" onClick={() => fling.current?.('favorite')} accent>
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
          </svg>
        </RoundButton>
        <RoundButton label="Marcar como leída" hint="Leída" onClick={() => fling.current?.('read')}>
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </RoundButton>
      </div>
      <p className="text-center text-[11.5px] text-[#8A8F99]">
        <span className="sm:hidden">Desliza a la derecha si ya la has leído, a la izquierda si no te interesa. «Más tarde» la deja sin leer.</span>
        <span className="hidden sm:inline">Teclado: → leída · ← no me interesa · ↑ favorita · ↓ más tarde</span>
      </p>
    </div>
    <Queue next={ordered.slice(1)} data={data} onPick={setFrontId} />
    </div>
  )
}

/** Lo que viene después en el mazo. Solo en pantallas anchas: en el móvil se lee de una en una. */
function Queue({ next, data, onPick }: { next: Signal[]; data: InvestmentData; onPick: (id: string) => void }) {
  if (next.length === 0) return null
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-4 rounded-[22px] bg-white p-4">
        <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5E636E]">A continuación · {next.length}</p>
        <ul className="flex max-h-[calc(100vh-8rem)] flex-col gap-1 overflow-y-auto">
          {next.map((s) => {
            const { subject } = context(s, data)
            return (
              <li key={s.id}>
                <button type="button" onClick={() => onPick(s.id)} className="flex w-full gap-3 rounded-xl px-2 py-2 text-left hover:bg-[#F4F6F9]" title="Leer esta ahora">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: AGENT_COLOR[s.agent] }} />
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-[13.5px] font-medium leading-snug text-[#121418]">{s.title}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-[#5E636E]">
                      {subject ? `${subject} · ` : ''}
                      {when(s.date)} · {ACTION[s.action].label}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </aside>
  )
}

function RoundButton({ children, label, hint, onClick, accent = false }: { children: ReactNode; label: string; hint: string; onClick: () => void; accent?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        className={`flex items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(18,20,24,0.10)] transition-transform active:scale-90 ${
          accent ? 'h-16 w-16 text-[#E3A33B]' : 'h-14 w-14 text-[#3A3F48]'
        }`}
      >
        {children}
      </button>
      <span className="text-[11px] text-[#5E636E]">{hint}</span>
    </div>
  )
}

function SwipeCard({
  s,
  data,
  actions,
  onDecide,
  flingRef,
}: {
  s: Signal
  data: InvestmentData
  actions: SignalActions
  onDecide: (s: Signal, v: Verdict) => void
  flingRef: React.MutableRefObject<((v: Verdict) => void) | null>
}) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useTransform(x, [-300, 0, 300], [-9, 0, 9])
  const readOpacity = useTransform(x, [30, SWIPE], [0, 1])
  const archiveOpacity = useTransform(x, [-SWIPE, -30], [1, 0])
  const favOpacity = useTransform(y, [-120, -20], [1, 0])
  const moved = useRef(false)
  const gone = useRef(false)

  const fling = useCallback(
    (v: Verdict) => {
      if (gone.current) return
      gone.current = true
      const w = typeof window !== 'undefined' ? window.innerWidth : 800
      const done = () => onDecide(s, v)
      if (v === 'favorite') {
        animate(y, -900, { duration: 0.32, ease: 'easeIn' })
        animate(x, 0, { duration: 0.32 }).then(done)
      } else if (v === 'later') {
        animate(y, 700, { duration: 0.3, ease: 'easeIn' }).then(done)
      } else animate(x, v === 'read' ? w + 200 : -w - 200, { duration: 0.3, ease: 'easeIn' }).then(done)
    },
    [onDecide, s, x, y],
  )
  useEffect(() => {
    flingRef.current = fling
  }, [fling, flingRef])

  return (
    <motion.div
      className="relative cursor-grab touch-pan-y active:cursor-grabbing"
      style={{ x, y, rotate, touchAction: 'pan-y' }}
      drag="x"
      dragDirectionLock
      dragElastic={0.9}
      dragMomentum={false}
      initial={{ scale: 0.96, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.18 }}
      onDragStart={() => {
        moved.current = true
      }}
      onDragEnd={(_, info) => {
        const dx = info.offset.x
        const vx = info.velocity.x
        if (dx > SWIPE || vx > 650) fling('read')
        else if (dx < -SWIPE || vx < -650) fling('archive')
        else animate(x, 0, { type: 'spring', stiffness: 500, damping: 32 })
        setTimeout(() => (moved.current = false), 0)
      }}
      onClickCapture={(e) => {
        if (moved.current) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
    >
      <SignalCard s={s} data={data} actions={actions} />
      <motion.div
        aria-hidden
        style={{ opacity: readOpacity }}
        className="pointer-events-none absolute left-5 top-6 rotate-[-10deg] rounded-xl border-[3px] border-[#1F9D6B] bg-white/90 px-3 py-1 text-[18px] font-bold tracking-wide text-[#1F9D6B]"
      >
        LEÍDA ✓
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: archiveOpacity }}
        className="pointer-events-none absolute right-5 top-6 rotate-[10deg] rounded-xl border-[3px] border-[#5E636E] bg-white/90 px-3 py-1 text-[18px] font-bold tracking-wide text-[#5E636E]"
      >
        NO ME INTERESA
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: favOpacity }}
        className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-xl border-[3px] border-[#E3A33B] bg-white/90 px-3 py-1 text-[18px] font-bold tracking-wide text-[#B07B1C]"
      >
        ★ FAVORITA
      </motion.div>
    </motion.div>
  )
}
