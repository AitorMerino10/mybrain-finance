"use client";

import { useState } from "react";
import type {
  AgentKey,
  InvestmentData,
  Report,
  Signal,
  Topic,
} from "@/lib/investments/types";
import { AGENTS } from "@/lib/investments/agents";
import {
  Card,
  CardTitle,
  DISPLAY,
  Empty,
  Pill,
  ToggleChip,
  fmtDate,
} from "./ui";

const ACTION: Record<
  Signal["action"],
  { label: string; tone: "up" | "down" | "mint" | "warn" | "neutral" | "ink" }
> = {
  buy: { label: "Comprar", tone: "up" },
  hold: { label: "Mantener", tone: "mint" },
  sell: { label: "Vender", tone: "down" },
  watch: { label: "Vigilar", tone: "warn" },
  none: { label: "Info", tone: "neutral" },
};
const IMPACT: Record<
  Signal["impact"],
  { label: string; tone: "up" | "down" | "neutral" | "warn" }
> = {
  positive: { label: "▲ Al alza", tone: "up" },
  negative: { label: "▼ A la baja", tone: "down" },
  neutral: { label: "Neutral", tone: "neutral" },
  mixed: { label: "Mixto", tone: "warn" },
};
const CONF: Record<Signal["confidence"], string> = {
  low: "confianza baja",
  medium: "confianza media",
  high: "confianza alta",
};

export type SignalPatch = { isRead?: boolean; isArchived?: boolean };
export type SignalActions = {
  onSignal: (s: Signal, patch: SignalPatch) => void;
  onFollow: (s: Signal, subject: string | null) => void;
  onTopic: (
    t: Topic,
    patch: {
      title?: string;
      note?: string | null;
      status?: "following" | "closed";
    },
  ) => void;
};

export function AgentTab({
  data,
  actions,
}: {
  data: InvestmentData;
  actions: SignalActions;
}) {
  const { onSignal } = actions;
  const [agent, setAgent] = useState<AgentKey | "all">("all");
  const [onlyUnread, setOnlyUnread] = useState(false);

  const lastByAgent = (key: AgentKey) => {
    const dates = [
      ...data.reports.filter((r) => r.agent === key).map((r) => r.date),
      ...data.signals.filter((s) => s.agent === key).map((s) => s.date),
    ];
    return dates.sort().pop() ?? null;
  };
  const latestPortfolio =
    data.reports.find((r) => r.agent === "portfolio") ?? null;
  const latestMarket = data.reports.find((r) => r.agent === "market") ?? null;
  const olderReports = data.reports.filter(
    (r) => r.id !== latestPortfolio?.id && r.id !== latestMarket?.id,
  );
  const signals = data.signals.filter(
    (s) => (agent === "all" || s.agent === agent) && (!onlyUnread || !s.isRead),
  );
  const unread = data.signals.filter((s) => !s.isRead).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(Object.keys(AGENTS) as AgentKey[]).map((key) => {
          const last = lastByAgent(key);
          return (
            <div
              key={key}
              className="rounded-xl bg-white px-3 py-2"
              title={AGENTS[key].description}
            >
              <p
                className="truncate text-[13px] font-semibold"
                style={{ fontFamily: DISPLAY }}
              >
                {AGENTS[key].label}
              </p>
              <p className="truncate text-[11px] text-[#5E636E]">
                {AGENTS[key].schedule} ·{" "}
                {last
                  ? `última ${fmtDate(last, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                  : "aún no ha trabajado"}
              </p>
            </div>
          );
        })}
      </div>

      <TopicsSection data={data} actions={actions} />

      {latestPortfolio && <ReportCard report={latestPortfolio} collapsed />}
      {latestMarket && <ReportCard report={latestMarket} collapsed />}
      {olderReports.length > 0 && <OlderReports reports={olderReports} />}

      <Card id="senales">
        <CardTitle
          right={unread > 0 ? <Pill tone="ink">{unread} sin leer</Pill> : null}
        >
          Señales
        </CardTitle>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          <ToggleChip active={agent === "all"} onClick={() => setAgent("all")}>
            Todas
          </ToggleChip>
          {(Object.keys(AGENTS) as AgentKey[]).map((key) => (
            <ToggleChip
              key={key}
              active={agent === key}
              onClick={() => setAgent(key)}
            >
              {AGENTS[key].label}
            </ToggleChip>
          ))}
          <ToggleChip
            active={onlyUnread}
            onClick={() => setOnlyUnread((v) => !v)}
          >
            Sin leer
          </ToggleChip>
        </div>
        {signals.length === 0 ? (
          <Empty>
            Sin señales todavía. Los agentes irán dejando aquí lo que
            encuentren.
          </Empty>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {signals.map((s) => (
              <SignalItem key={s.id} s={s} data={data} actions={actions} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function SignalItem({
  s,
  data,
  actions,
  hideFollow = false,
}: {
  s: Signal;
  data: InvestmentData;
  actions: SignalActions;
  hideFollow?: boolean;
}) {
  const { onSignal, onFollow } = actions;
  const inst = s.instrumentId
    ? data.instruments.find((i) => i.id === s.instrumentId)
    : undefined;
  const subject = inst?.name ?? s.subject;
  const held = Boolean(inst && !inst.isWatchlist);
  const thesis = s.instrumentId
    ? (data.theses.find((t) => t.instrumentId === s.instrumentId)?.thesis ??
      null)
    : null;
  const topic = s.topicId
    ? (data.topics.find((t) => t.id === s.topicId) ?? null)
    : null;
  const following = topic?.status === "following";
  return (
    <li
      className={`rounded-xl border p-3 ${s.isRead ? "border-[rgba(18,20,24,0.06)] bg-[#FAFAF8]" : "border-[rgba(18,20,24,0.12)] bg-white"}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone={ACTION[s.action].tone}>{ACTION[s.action].label}</Pill>
        <Pill tone={IMPACT[s.impact].tone}>{IMPACT[s.impact].label}</Pill>
        {subject && (
          <span className="text-[12px] font-semibold">{subject}</span>
        )}
        <span className="ml-auto text-[11px] text-[#5E636E]">
          {fmtDate(s.date, { day: "numeric", month: "short" })}
        </span>
        {!hideFollow && (
          <button
            type="button"
            onClick={() =>
              following && topic
                ? actions.onTopic(topic, { status: "closed" })
                : onFollow(s, subject)
            }
            aria-pressed={following}
            aria-label={following ? "Dejar de seguir" : "Seguir este tema"}
            title={
              following
                ? "Siguiendo · pulsa para dejar de seguir"
                : "Seguir este tema"
            }
            className={`-my-1 flex h-8 w-8 items-center justify-center rounded-full text-[20px] leading-none transition-colors ${
              following
                ? "text-[#E3A33B]"
                : "text-[#A6AAB2] hover:text-[#E3A33B]"
            }`}
          >
            {following ? "★" : "☆"}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[14px] font-semibold leading-snug">{s.title}</p>
      <p className="mt-1 whitespace-pre-line text-[13px] leading-snug text-[#3A3F48]">
        {s.summary}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#5E636E]">
        <span>{CONF[s.confidence]}</span>
        {s.horizon && <span>· {s.horizon}</span>}
        {s.urls
          .filter((u) => /^https?:\/\//i.test(u))
          .slice(0, 3)
          .map((u) => (
            <a
              key={u}
              href={u}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {hostOf(u)}
            </a>
          ))}
        <span className="ml-auto flex flex-wrap gap-3">
          <ClaudeLink prompt={signalPrompt(s, subject, held, thesis)} />
          <button
            type="button"
            className="font-medium underline"
            onClick={() => onSignal(s, { isRead: !s.isRead })}
          >
            {s.isRead ? "Marcar sin leer" : "Leída"}
          </button>
          <button
            type="button"
            className="font-medium underline"
            onClick={() => onSignal(s, { isArchived: true })}
          >
            Archivar
          </button>
        </span>
      </div>
    </li>
  );
}

const CLAUDE_MAX = 6000;

/** Abre un chat nuevo en Claude con el contexto ya escrito, para seguir el análisis desde ahí. */
function ClaudeLink({
  prompt,
  label = "Hablarlo con Claude ↗",
}: {
  prompt: string;
  label?: string;
}) {
  const q =
    prompt.length > CLAUDE_MAX
      ? `${prompt.slice(0, CLAUDE_MAX)}\n[…recortado]`
      : prompt;
  return (
    <a
      href={`https://claude.ai/new?q=${encodeURIComponent(q)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-[#0E1A2E] underline decoration-[#8EC5FF] decoration-2 underline-offset-2"
    >
      {label}
    </a>
  );
}

function signalPrompt(
  s: Signal,
  subject: string | null,
  held: boolean,
  thesis: string | null,
) {
  const lines = [
    "Quiero profundizar en esta señal que ha encontrado mi agente de inversiones. Ayúdame a entenderla, contrasta las fuentes y dime qué haría sentido hacer.",
    "",
    `Señal: ${s.title}`,
    `Fecha: ${s.date.slice(0, 10)} · Agente: ${AGENTS[s.agent].label}`,
    subject ? `Sobre: ${subject}${held ? " (la tengo en cartera)" : ""}` : null,
    `Impacto: ${IMPACT[s.impact].label.replace(/[▲▼]\s*/, "")} · Acción sugerida: ${ACTION[s.action].label} · ${CONF[s.confidence]}${s.horizon ? ` · horizonte: ${s.horizon}` : ""}`,
    "",
    "Resumen del agente:",
    s.summary,
    thesis ? `\nMi tesis para esta posición: ${thesis}` : null,
    s.urls.length
      ? `\nFuentes:\n${s.urls.map((u) => `- ${u}`).join("\n")}`
      : null,
  ];
  return lines.filter((l) => l !== null).join("\n");
}

function reportPrompt(r: Report) {
  return [
    `Este es el informe «${r.title}» que ha escrito mi agente de inversiones (${AGENTS[r.agent].label}, ${r.date.slice(0, 10)}). Quiero comentarlo contigo y profundizar en lo que dice.`,
    "",
    r.body,
  ].join("\n");
}

const PAGE = 5;

function OlderReports({ reports }: { reports: Report[] }) {
  const [agent, setAgent] = useState<AgentKey | "all">("all");
  const [page, setPage] = useState(0);
  const list = reports.filter((r) => agent === "all" || r.agent === agent);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * PAGE, current * PAGE + PAGE);
  const agentsWith = (Object.keys(AGENTS) as AgentKey[]).filter((k) =>
    reports.some((r) => r.agent === k),
  );
  return (
    <Card>
      <CardTitle
        right={
          <span className="text-[12px] text-[#5E636E]">
            {list.length} informes
          </span>
        }
      >
        Informes anteriores
      </CardTitle>
      {agentsWith.length > 1 && (
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          <ToggleChip
            active={agent === "all"}
            onClick={() => {
              setAgent("all");
              setPage(0);
            }}
          >
            Todos
          </ToggleChip>
          {agentsWith.map((k) => (
            <ToggleChip
              key={k}
              active={agent === k}
              onClick={() => {
                setAgent(k);
                setPage(0);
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
  );
}

function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "enlace";
  }
}

function ReportCard({
  report,
  collapsed = false,
  nested = false,
}: {
  report: Report;
  collapsed?: boolean;
  nested?: boolean;
}) {
  const [open, setOpen] = useState(!collapsed);
  const Wrap = nested ? NestedBox : Card;
  return (
    <Wrap>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <div>
          <p className="text-[11.5px] text-[#5E636E]">
            {AGENTS[report.agent].label} · {fmtDate(report.date)}
          </p>
          <h2
            className={
              nested
                ? "text-[14.5px] font-semibold"
                : "text-[17px] font-semibold"
            }
            style={{ fontFamily: DISPLAY }}
          >
            {report.title}
          </h2>
        </div>
        <span className="text-[#5E636E]">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <>
          <Markdown text={report.body} />
          <p className="mt-3 text-[12px]">
            <ClaudeLink
              prompt={reportPrompt(report)}
              label="Comentar este informe con Claude ↗"
            />
          </p>
        </>
      )}
    </Wrap>
  );
}

function NestedBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[rgba(18,20,24,0.08)] bg-[#FAFAF8] p-3">
      {children}
    </div>
  );
}

/** Markdown mínimo: títulos (#), listas (- ) y negritas (**). Se pinta como texto, nunca como HTML. */
function Markdown({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="mt-3 flex flex-col gap-1.5 text-[13.5px] leading-relaxed text-[#2A2E36]">
      {lines.map((line, i) => {
        const t = line.trim();
        if (!t) return <div key={i} className="h-1" />;
        if (t.startsWith("#")) {
          return (
            <h3
              key={i}
              className="mt-2 text-[14.5px] font-semibold text-[#121418]"
              style={{ fontFamily: DISPLAY }}
            >
              {t.replace(/^#+\s*/, "")}
            </h3>
          );
        }
        if (/^[-*]\s/.test(t)) {
          return (
            <p key={i} className="flex gap-2 pl-1">
              <span aria-hidden>•</span>
              <span>{bold(t.replace(/^[-*]\s/, ""))}</span>
            </p>
          );
        }
        return <p key={i}>{bold(t)}</p>;
      })}
    </div>
  );
}

function bold(t: string) {
  return t
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        <span key={i}>{part}</span>
      ),
    );
}

/** Señales que cuelgan de un tema: las que los agentes ligaron y la de origen. */
function topicSignals(data: InvestmentData, t: Topic) {
  return data.signals.filter(
    (s) => s.topicId === t.id || s.id === t.originSignalId,
  );
}

function TopicsSection({
  data,
  actions,
}: {
  data: InvestmentData;
  actions: SignalActions;
}) {
  const [showClosed, setShowClosed] = useState(false);
  const following = data.topics.filter((t) => t.status === "following");
  const closed = data.topics.filter((t) => t.status === "closed");
  const list = showClosed ? closed : following;
  if (data.topics.length === 0) {
    return (
      <div
        id="seguidos"
        className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12.5px] text-[#5E636E]"
      >
        <span className="text-[16px] text-[#E3A33B]">☆</span>
        <span>
          <strong className="text-[#121418]">Seguidos:</strong> pulsa la
          estrella de una señal para que los agentes sigan investigando ese
          tema.
        </span>
      </div>
    );
  }
  return (
    <Card id="seguidos">
      <CardTitle
        right={
          <span className="text-[12px] text-[#5E636E]">
            {following.length} siguiendo
          </span>
        }
      >
        Seguidos
      </CardTitle>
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
        <Empty>
          {showClosed
            ? "No has dejado de seguir ningún tema."
            : "No sigues ningún tema ahora mismo."}
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {list.map((t) => (
            <TopicItem key={t.id} t={t} data={data} actions={actions} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function TopicItem({
  t,
  data,
  actions,
}: {
  t: Topic;
  data: InvestmentData;
  actions: SignalActions;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(t.title);
  const [note, setNote] = useState(t.note ?? "");
  const signals = topicSignals(data, t);
  const inst = t.instrumentId
    ? data.instruments.find((i) => i.id === t.instrumentId)
    : undefined;
  const prompt = [
    `Estoy siguiendo este tema de inversión: «${t.title}».`,
    t.note ? `Lo que me interesa: ${t.note}` : null,
    inst
      ? `Relacionado con: ${inst.name}${inst.isWatchlist ? "" : " (lo tengo en cartera)"}`
      : null,
    t.lastUpdate ? `Última novedad del agente: ${t.lastUpdate}` : null,
    "",
    "Señales guardadas:",
    ...signals.map(
      (s) =>
        `- ${s.date.slice(0, 10)} · ${s.title}: ${s.summary}${s.urls.length ? ` (fuentes: ${s.urls.join(", ")})` : ""}`,
    ),
    "",
    "Ayúdame a ver cómo ha evolucionado y qué haría sentido hacer.",
  ]
    .filter((l) => l !== null)
    .join("\n");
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
              {t.status === "following" ? (
                <span className="text-[#E3A33B]">★ </span>
              ) : (
                ""
              )}
              {t.title}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#5E636E]">
              {inst ? `${inst.name} · ` : ""}
              {signals.length} {signals.length === 1 ? "señal" : "señales"} ·
              desde {fmtDate(t.created, { day: "numeric", month: "short" })}
              {t.lastChecked
                ? ` · revisado ${fmtDate(t.lastChecked, { day: "numeric", month: "short" })}`
                : ""}
            </p>
            {t.lastUpdate && (
              <p className="mt-0.5 line-clamp-1 text-[12px] leading-snug text-[#3A3F48]">
                Última novedad: {t.lastUpdate}
              </p>
            )}
          </div>
          <span className="text-[#5E636E]">{open ? "−" : "+"}</span>
        </button>
        {t.status === "following" ? (
          <button
            type="button"
            onClick={() => actions.onTopic(t, { status: "closed" })}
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
            onClick={() => actions.onTopic(t, { status: "following" })}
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
          {editing ? (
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
                    });
                    setEditing(false);
                  }}
                >
                  Guardar
                </button>
                <button
                  type="button"
                  className="text-[12.5px] underline"
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            t.note && (
              <p className="rounded-xl bg-[#F7F7F5] p-3 text-[12.5px] text-[#3A3F48]">
                Lo que me interesa: {t.note}
              </p>
            )
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
            <ClaudeLink prompt={prompt} label="Hablar del tema con Claude ↗" />
            {!editing && (
              <button
                type="button"
                className="font-medium underline"
                onClick={() => setEditing(true)}
              >
                Editar título y nota
              </button>
            )}
          </div>
          {signals.length === 0 ? (
            <Empty>Todavía no hay señales de este tema.</Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {signals.map((s) => (
                <SignalItem
                  key={s.id}
                  s={s}
                  data={data}
                  actions={actions}
                  hideFollow
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

/** Todas las señales guardadas de una inversión concreta, con sus temas. */
export function InstrumentSignals({
  instrumentId,
  data,
  actions,
}: {
  instrumentId: string;
  data: InvestmentData;
  actions: SignalActions;
}) {
  const signals = data.signals.filter((s) => s.instrumentId === instrumentId);
  const topics = data.topics.filter(
    (t) => t.instrumentId === instrumentId && t.status === "following",
  );
  return (
    <div className="flex flex-col gap-3">
      {topics.length > 0 && (
        <p className="text-[12.5px] text-[#3A3F48]">
          Siguiendo: {topics.map((t) => t.title).join(" · ")}
        </p>
      )}
      {signals.length === 0 ? (
        <Empty>
          Los agentes aún no han guardado señales de esta inversión.
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {signals.map((s) => (
            <SignalItem key={s.id} s={s} data={data} actions={actions} />
          ))}
        </ul>
      )}
    </div>
  );
}
