'use client'

import { useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { usePathname, useSearchParams } from 'next/navigation'
import { getInvestmentData } from '@/lib/investments/data'
import { supabase } from '@/lib/supabase'
import { SectionRefreshProvider, useSectionData } from '@/components/mybrain/useSectionData'
import { tabUrl } from '@/lib/mybrain/section-share'
import { SECTION_THEME_COLOR, setThemeColor } from '@/components/SectionSplash'
import type { Instrument, InvestmentData, KindDef, Operation, Position, Signal } from '@/lib/investments/types'
import { buildEvolution, buildPeriods, buildPositions } from '@/lib/investments/positions'
import { deleteOperation, followSignal, setSignalState, updateTopic } from '@/lib/investments/mutations'
import { BrokerSplit, SummaryTab } from './SummaryTab'
import { OperationsTab } from './OperationsTab'
import { DividendsTab } from './DividendsTab'
import { AgentTab, InstrumentSignals, type SignalActions, type SignalPatch } from './AgentTab'
import { ThesisTab } from './ThesisTab'
import { CaptureSheet, type ValuationEdit } from './CaptureSheet'
import { InstrumentSheet } from './InstrumentSheet'
import { PrivateTab } from './PrivateTab'
import { SettingsTab } from './SettingsTab'
import { DEFAULT_FILTERS, filterData, isMarketKind, type Filters } from '@/lib/investments/analytics'
import { HiddenProvider, useHiddenState } from '@/lib/investments/hidden'
import { maskData } from '@/lib/investments/mask'
import { HiddenToggle } from './HiddenMode'
import { DISPLAY, Sheet, ToggleChip, fmtEur, fmtPct, fmtSigned, inputClass } from './ui'

const GAIN = '#90EBD6'
const LOSS = '#F2B8A8'
const toneDark = (n: number | null) => (n == null || Math.abs(n) < 0.005 ? '#A6AAB2' : n > 0 ? GAIN : LOSS)

const TABS = [
  { key: 'ahora', label: 'Mi cartera' },
  { key: 'historico', label: 'Movimientos' },
  { key: 'dividendos', label: 'Dividendos y costes' },
  { key: 'fever', label: 'Fever' },
  { key: 'agente', label: 'Noticias y señales' },
  { key: 'tesis', label: 'Tesis y reglas' },
  { key: 'ajustes', label: 'Configuración' },
] as const
type TabKey = (typeof TABS)[number]['key']

/** `readOnly`: son las inversiones de otra persona de la familia; se miran pero no se tocan. */
export default function InvestmentsClient({
  data: initialData,
  userId,
  readOnly: isShared = false,
  initialHidden = false,
}: {
  data: InvestmentData
  userId: string
  readOnly?: boolean
  initialHidden?: boolean
}) {
  const hidden = useHiddenState(initialHidden)
  // Con el modo oculto no se edita: los formularios enseñan importes y los datos que se pintan no son los de verdad.
  const readOnly = isShared || hidden
  const { data: serverData, refresher } = useSectionData(initialData, `inversiones:${userId}`, () =>
    getInvestmentData(supabase as unknown as SupabaseClient, userId, { readOnly: true })
  )
  const pathname = usePathname()
  const params = useSearchParams()
  const raw = params.get('tab')
  const tabs = readOnly ? TABS.filter((t) => t.key !== 'ajustes') : TABS
  const [chosenTab, setTabState] = useState<TabKey>(TABS.some((t) => t.key === raw) ? (raw as TabKey) : 'ahora')
  const tab = tabs.some((t) => t.key === chosenTab) ? chosenTab : 'ahora'
  const [capture, setCapture] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [editOperation, setEditOperation] = useState<Operation | null>(null)
  const [editValuation, setEditValuation] = useState<ValuationEdit | null>(null)
  const [editInstrument, setEditInstrument] = useState<Instrument | null>(null)
  const [signalsFor, setSignalsFor] = useState<string | null>(null)
  // Cambios de las señales que se ven al momento (deslizar una tarjeta no espera a Supabase).
  const [signalPatches, setSignalPatches] = useState<Record<string, SignalPatch>>({})
  const patched = useMemo<InvestmentData>(() => {
    if (Object.keys(signalPatches).length === 0) return serverData
    const signals = serverData.signals
      .filter((s) => !signalPatches[s.id]?.isArchived)
      .map((s) => {
        const p = signalPatches[s.id]
        if (!p) return s
        return { ...s, isRead: p.isRead ?? s.isRead, isFavorite: p.isFavorite ?? s.isFavorite }
      })
    return { ...serverData, signals }
  }, [serverData, signalPatches])
  const data = useMemo(() => (hidden ? maskData(patched) : patched), [hidden, patched])
  // Al ocultar (también desde otra pestaña) se cierra cualquier formulario abierto.
  useEffect(() => {
    if (!hidden) return
    setCapture(false)
    setEditOperation(null)
    setEditValuation(null)
    setEditInstrument(null)
  }, [hidden])

  const setTab = (key: TabKey) => {
    setTabState(key)
    window.history.replaceState(null, '', tabUrl(pathname, key === 'ahora' ? null : key))
  }

  useEffect(() => {
    setThemeColor(SECTION_THEME_COLOR.inversiones)
    return () => setThemeColor(SECTION_THEME_COLOR.finance)
  }, [])

  const all = useMemo(() => buildPositions(data), [data])
  const openKeys = useMemo(() => new Set(all.open.map((p) => p.key)), [all])
  const view = useMemo(() => filterData(data, filters, openKeys), [data, filters, openKeys])
  const { open, closed } = useMemo(() => buildPositions(view), [view])
  const value = open.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  const periods = useMemo(() => buildPeriods(view, buildEvolution(view)), [view])
  const groups = data.kinds.filter((k) => data.instruments.some((i) => !i.isWatchlist && i.kindId === k.id))
  // «Bolsa» marca de una vez todos sus tipos; solo hace falta si son varios y hay algo más aparte
  const marketKinds = groups.filter((k) => isMarketKind(k.base))
  const otherKinds = groups.filter((k) => !isMarketKind(k.base))
  const canPickMarket = marketKinds.length > 1 && otherKinds.length > 0
  const isPicked = (list: KindDef[]) => list.every((k) => filters.kinds.includes(k.id))
  /** Marca o desmarca tipos; con todos o ninguno marcados se vuelve a «Todo». */
  const toggleKinds = (list: KindDef[]) => {
    const off = isPicked(list)
    const kinds = groups.filter((k) => (list.includes(k) ? !off : filters.kinds.includes(k.id))).map((k) => k.id)
    setFilter({ kinds: kinds.length === groups.length ? [] : kinds })
  }
  const unlisted = data.instruments.filter((i) => i.kind === 'unlisted' && !i.isWatchlist)
  const privateLabel = unlisted.length === 1 ? unlisted[0].name : 'No cotizadas'
  const setFilter = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }))
  const showFilters = tab === 'ahora' || tab === 'historico' || tab === 'dividendos'
  const onEditValue = (p: Position) =>
    setEditValuation({
      instrumentId: p.instrument.id,
      broker: p.broker,
      date: p.valueDate ?? new Date().toISOString().slice(0, 10),
      valueEur: p.valueEur ?? p.investedEur,
      quantity: p.quantity,
    })
  const unread = data.signals.filter((s) => !s.isRead).length

  const onDelete = async (op: Operation) => {
    if (!window.confirm('¿Borrar esta operación?')) return
    try {
      await deleteOperation(op.id)
      refresher.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido borrar.')
    }
  }
  const onSignal = async (s: Signal, patch: SignalPatch) => {
    setSignalPatches((all) => ({ ...all, [s.id]: { ...all[s.id], ...patch } }))
    try {
      await setSignalState(s.id, patch)
      refresher.refresh()
    } catch (e) {
      setSignalPatches((all) => {
        const { [s.id]: _dropped, ...rest } = all
        return rest
      })
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    }
  }

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn()
      refresher.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    }
  }
  const actions: SignalActions | null = readOnly ? null : {
    onSignal,
    onFollow: (s, subject) => run(() => followSignal(userId, { id: s.id, title: s.title, subject, instrumentId: s.instrumentId })),
    onTopic: (t, patch) => run(() => updateTopic(t.id, patch)),
  }
  const signalsInstrument = signalsFor ? data.instruments.find((i) => i.id === signalsFor) : undefined

  const allTime = periods.find((p) => p.key === 'all')
  const marketPicked = canPickMarket && isPicked(marketKinds)
  const groupName =
    filters.kinds.length === 0
      ? 'todo'
      : [...(marketPicked ? ['Bolsa'] : []), ...groups.filter((k) => filters.kinds.includes(k.id) && !(marketPicked && isMarketKind(k.base))).map((k) => k.name)].join(' + ')

  return (
    <SectionRefreshProvider value={refresher}>
    <HiddenProvider value={hidden}>
    <div className="min-h-[calc(100vh-4rem)] bg-[#EEF1F5] pb-32 text-[#121418]">
      <div className="mb-5 bg-[#0E1A2E] px-4 pt-6 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
          <header className="flex flex-col gap-1">
            <div className="mb-1 flex items-center justify-between gap-3">
              <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em] text-[#A6AAB2]">Inversiones</h1>
              <HiddenToggle />
            </div>
            <p className="text-[40px] font-bold leading-none tracking-tight sm:text-[48px]" style={{ fontFamily: DISPLAY, color: hidden ? toneDark(allTime?.pct ?? null) : undefined }}>
              {hidden ? fmtPct(allTime?.pct) : fmtEur(value)}
            </p>
            <p className="text-[13px] text-[#A6AAB2]">
              {hidden ? `Rentabilidad desde que empezamos · ${groupName}` : filters.kinds.length === 0 && filters.scope === 'current' ? 'Lo que vale hoy todo lo que tenemos' : `Lo que vale hoy · ${groupName}`}
            </p>
          </header>

          {periods.length > 0 && <p className="-mb-3 text-[12px] text-[#A6AAB2]">Lo que hemos ganado o perdido, sin contar el dinero que metemos o sacamos</p>}
          {periods.length > 0 && (
            <dl className={`grid gap-3 ${hidden ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
              {periods.filter((p) => !hidden || p.key !== 'all').map((p) => (
                <div key={p.key} className="rounded-2xl bg-white/[0.07] px-4 py-3">
                  <dt className="text-[11px] uppercase tracking-[0.1em] text-[#A6AAB2]">{p.label}</dt>
                  <dd className="mt-1 text-[22px] font-semibold leading-tight" style={{ fontFamily: DISPLAY, color: toneDark(p.gainEur) }}>
                    {hidden ? fmtPct(p.pct) : p.gainEur == null ? '—' : fmtSigned(p.gainEur)}
                  </dd>
                  {!hidden && <dd className="text-[13px] font-medium" style={{ color: toneDark(p.pct) }}>{p.pct == null ? '' : fmtPct(p.pct)}</dd>}
                </div>
              ))}
            </dl>
          )}

          <nav aria-label="Secciones de inversiones" className="-mb-px flex gap-6 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={tab === t.key ? 'page' : undefined}
                className={`shrink-0 border-b-2 pb-3 pt-1 text-[13px] ${
                  tab === t.key ? 'border-[#8EC5FF] font-semibold text-[#8EC5FF]' : 'border-transparent text-[#A6AAB2] hover:text-white'
                }`}
              >
                {t.key === 'fever' ? privateLabel : t.label}
                {t.key === 'agente' && !readOnly && unread > 0 && (
                  <span className="ml-1.5 rounded-full bg-[#8EC5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#121418]">{unread}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* key: al cambiar de modo se monta de nuevo, para que ningún formulario se quede con textos tapados y los guarde. */}
      <div key={hidden ? 'oculto' : 'normal'} className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 sm:px-6 lg:px-8">
        {error && (
          <p role="alert" className="rounded-xl bg-[rgba(196,85,63,0.08)] p-3 text-sm text-[#A3442F]">
            {error}
          </p>
        )}
        {showFilters && (
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-3">
            <div className="flex gap-2 overflow-x-auto pb-1">
              <ToggleChip active={filters.kinds.length === 0} onClick={() => setFilter({ kinds: [] })}>Todo</ToggleChip>
              {canPickMarket && (
                <ToggleChip active={marketPicked} onClick={() => toggleKinds(marketKinds)}>Bolsa</ToggleChip>
              )}
              {(canPickMarket ? otherKinds : groups).map((g) => (
                <ToggleChip key={g.id} active={filters.kinds.includes(g.id)} onClick={() => toggleKinds([g])}>{g.name}</ToggleChip>
              ))}
              {canPickMarket && <span className="mx-1 w-px shrink-0 bg-[rgba(18,20,24,0.12)]" />}
              {canPickMarket && marketKinds.map((g) => (
                <ToggleChip key={g.id} active={filters.kinds.includes(g.id)} onClick={() => toggleKinds([g])}>{g.name}</ToggleChip>
              ))}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              <ToggleChip active={filters.scope === 'current'} onClick={() => setFilter({ scope: 'current' })}>Solo lo que tengo hoy</ToggleChip>
              <ToggleChip active={filters.scope === 'all'} onClick={() => setFilter({ scope: 'all' })}>Incluir lo ya vendido</ToggleChip>
            </div>
            <div className="grid grid-cols-2 items-end gap-2 text-[12px] text-[#5E636E] sm:flex sm:flex-wrap sm:items-center sm:text-[12.5px]">
              <label className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                Desde
                <input type="date" className={`${inputClass} h-10 w-full min-w-0 appearance-none text-[14px] sm:h-9 sm:w-[150px] sm:text-[13px] [&::-webkit-date-and-time-value]:text-left`} value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} />
              </label>
              <label className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                Hasta
                <input type="date" className={`${inputClass} h-10 w-full min-w-0 appearance-none text-[14px] sm:h-9 sm:w-[150px] sm:text-[13px] [&::-webkit-date-and-time-value]:text-left`} value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} />
              </label>
              {(filters.from || filters.to) && (
                <button type="button" className="col-span-2 justify-self-start underline" onClick={() => setFilter({ from: '', to: '' })}>Quitar fechas</button>
              )}
            </div>
          </div>
        )}
        {tab === 'ahora' && (
          <SummaryTab
            data={view}
            open={open}
            closed={closed}
            showClosed={filters.scope === 'all'}
            from={filters.from}
            to={filters.to}
            onEditValue={readOnly ? undefined : onEditValue}
            onEditInstrument={readOnly ? undefined : setEditInstrument}
            onShowSignals={setSignalsFor}
          />
        )}
        {tab === 'historico' && <OperationsTab data={view} onDelete={readOnly ? undefined : onDelete} onEdit={readOnly ? undefined : setEditOperation} onShowSignals={setSignalsFor} from={filters.from} to={filters.to} />}
        {tab === 'historico' && <BrokerSplit open={open} brokers={data.brokers} />}
        {tab === 'dividendos' && <DividendsTab data={view} open={open} />}
        {tab === 'ajustes' && <SettingsTab data={data} userId={userId} />}
        {tab === 'fever' && <PrivateTab data={data} userId={userId} readOnly={readOnly} onEditOperation={setEditOperation} />}
        {tab === 'agente' && <AgentTab data={data} actions={actions} />}
        {tab === 'tesis' && <ThesisTab data={data} />}
      </div>

      {!readOnly && (
        <>
          <button
            type="button"
            onClick={() => setCapture(true)}
            style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
            className="fixed right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-[#0E1A2E] px-6 text-[14px] font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] ring-2 ring-[#8EC5FF] lg:right-8"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
            Apuntar
          </button>

          <CaptureSheet
            open={capture || editOperation != null || editValuation != null}
            onClose={() => {
              setCapture(false)
              setEditOperation(null)
              setEditValuation(null)
            }}
            data={data}
            positions={all.open}
            userId={userId}
            editOperation={editOperation}
            editValuation={editValuation}
          />
          <InstrumentSheet instrument={editInstrument} kinds={data.kinds} onClose={() => setEditInstrument(null)} />
        </>
      )}
      <Sheet open={signalsFor != null} onClose={() => setSignalsFor(null)} title={`Señales · ${signalsInstrument?.name ?? ''}`}>
        {signalsFor && <InstrumentSignals instrumentId={signalsFor} data={data} actions={actions} />}
      </Sheet>
    </div>
    </HiddenProvider>
    </SectionRefreshProvider>
  )
}
