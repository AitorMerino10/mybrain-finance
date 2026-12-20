'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SECTION_THEME_COLOR, setThemeColor } from '@/components/SectionSplash'
import type { InvestmentData, Operation, Signal } from '@/lib/investments/types'
import { buildEvolution, buildPeriods, buildPositions } from '@/lib/investments/positions'
import { deleteOperation, setSignalState } from '@/lib/investments/mutations'
import { BrokerSplit, SummaryTab } from './SummaryTab'
import { OperationsTab } from './OperationsTab'
import { DividendsTab } from './DividendsTab'
import { AgentTab } from './AgentTab'
import { ThesisTab } from './ThesisTab'
import { CaptureSheet } from './CaptureSheet'
import { DISPLAY, fmtEur, fmtPct, fmtSigned } from './ui'

const GAIN = '#90EBD6'
const LOSS = '#F2B8A8'
const toneDark = (n: number | null) => (n == null || Math.abs(n) < 0.005 ? '#A6AAB2' : n > 0 ? GAIN : LOSS)

const TABS = [
  { key: 'ahora', label: 'Ahora' },
  { key: 'historico', label: 'Histórico' },
  { key: 'dividendos', label: 'Dividendos y costes' },
  { key: 'agente', label: 'Agente' },
  { key: 'tesis', label: 'Tesis y reglas' },
] as const
type TabKey = (typeof TABS)[number]['key']

export default function InvestmentsClient({ data, userId }: { data: InvestmentData; userId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const raw = params.get('tab')
  const [tab, setTabState] = useState<TabKey>(TABS.some((t) => t.key === raw) ? (raw as TabKey) : 'ahora')
  const [capture, setCapture] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setTab = (key: TabKey) => {
    setTabState(key)
    window.history.replaceState(null, '', key === 'ahora' ? pathname : `${pathname}?tab=${key}`)
  }

  useEffect(() => {
    setThemeColor(SECTION_THEME_COLOR.inversiones)
    return () => setThemeColor(SECTION_THEME_COLOR.finance)
  }, [])

  const { open, closed } = useMemo(() => buildPositions(data), [data])
  const value = open.reduce((s, p) => s + (p.valueEur ?? p.investedEur), 0)
  const periods = useMemo(() => buildPeriods(data, buildEvolution(data)), [data])
  const unread = data.signals.filter((s) => !s.isRead).length

  const onDelete = async (op: Operation) => {
    if (!window.confirm('¿Borrar esta operación?')) return
    try {
      await deleteOperation(op.id)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido borrar.')
    }
  }
  const onSignal = async (s: Signal, patch: { isRead?: boolean; isArchived?: boolean }) => {
    try {
      await setSignalState(s.id, patch)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar.')
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F2F2F0] pb-32 text-[#121418]">
      <div className="mb-5 bg-[#121418] px-4 pt-6 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <header className="flex flex-col gap-1">
            <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em] text-[#A6AAB2]">Inversiones</h1>
            <p className="text-[40px] font-bold leading-none tracking-tight sm:text-[48px]" style={{ fontFamily: DISPLAY }}>
              {fmtEur(value)}
            </p>
            <p className="text-[13px] text-[#A6AAB2]">Lo que vale hoy todo lo que tenemos</p>
          </header>

          {periods.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {periods.map((p) => (
                <div key={p.key} className="rounded-2xl bg-white/[0.06] px-4 py-3">
                  <dt className="text-[11px] uppercase tracking-[0.1em] text-[#A6AAB2]">{p.label}</dt>
                  <dd className="mt-1 text-[22px] font-semibold leading-tight" style={{ fontFamily: DISPLAY, color: toneDark(p.gainEur) }}>
                    {p.gainEur == null ? '—' : fmtSigned(p.gainEur)}
                  </dd>
                  <dd className="text-[13px] font-medium" style={{ color: toneDark(p.pct) }}>{p.pct == null ? '' : fmtPct(p.pct)}</dd>
                </div>
              ))}
            </dl>
          )}

          <nav aria-label="Secciones de inversiones" className="-mb-px flex gap-6 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={tab === t.key ? 'page' : undefined}
                className={`shrink-0 border-b-2 pb-3 pt-1 text-[13px] ${
                  tab === t.key ? 'border-[#90EBD6] font-semibold text-[#90EBD6]' : 'border-transparent text-[#A6AAB2] hover:text-white'
                }`}
              >
                {t.label}
                {t.key === 'agente' && unread > 0 && (
                  <span className="ml-1.5 rounded-full bg-[#90EBD6] px-1.5 py-0.5 text-[10px] font-bold text-[#121418]">{unread}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 sm:px-6 lg:px-8">
        {error && (
          <p role="alert" className="rounded-xl bg-[rgba(196,85,63,0.08)] p-3 text-sm text-[#A3442F]">
            {error}
          </p>
        )}
        {tab === 'ahora' && <SummaryTab data={data} open={open} closed={closed} />}
        {tab === 'historico' && <OperationsTab data={data} onDelete={onDelete} />}
        {tab === 'historico' && <BrokerSplit open={open} />}
        {tab === 'dividendos' && <DividendsTab data={data} open={open} />}
        {tab === 'agente' && <AgentTab data={data} onSignal={onSignal} />}
        {tab === 'tesis' && <ThesisTab data={data} />}
      </div>

      <button
        type="button"
        onClick={() => setCapture(true)}
        style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
        className="fixed right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-[#121418] px-6 text-[14px] font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] ring-2 ring-[#90EBD6] lg:right-8"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        Apuntar
      </button>

      <CaptureSheet open={capture} onClose={() => setCapture(false)} data={data} positions={open} userId={userId} />
    </div>
  )
}
