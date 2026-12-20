'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SECTION_THEME_COLOR, setThemeColor } from '@/components/SectionSplash'
import type { InvestmentData, Operation, Signal } from '@/lib/investments/types'
import { buildPositions } from '@/lib/investments/positions'
import { deleteOperation, setSignalState } from '@/lib/investments/mutations'
import { SummaryTab } from './SummaryTab'
import { OperationsTab } from './OperationsTab'
import { DividendsTab } from './DividendsTab'
import { AgentTab } from './AgentTab'
import { ThesisTab } from './ThesisTab'
import { CaptureSheet } from './CaptureSheet'
import { DISPLAY, fmtEur, fmtPct, fmtSigned } from './ui'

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
  const invested = open.reduce((s, p) => s + p.investedEur, 0)
  const pnl = value - invested
  const week = open.reduce((s, p) => s + (p.weekChangeEur ?? 0), 0)
  const hasWeek = open.some((p) => p.weekChangeEur != null)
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
    <div className="-mx-4 -my-6 min-h-[calc(100vh-4rem)] bg-[#F2F2F0] px-4 pb-32 pt-5 text-[#121418] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="-mx-4 -mt-5 mb-5 bg-[#121418] px-4 pt-6 text-white sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-5">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-[36px] font-bold leading-none tracking-tight" style={{ fontFamily: DISPLAY }}>Inversiones</h1>
              <p className="mt-1.5 text-[14px] text-[#A6AAB2]">Lo que tenemos, lo que hicimos y lo que nos cuesta</p>
            </div>
            <dl className="grid grid-cols-3 gap-4 sm:text-right" style={{ fontFamily: DISPLAY }}>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.1em] text-[#A6AAB2]">Vale</dt>
                <dd className="text-[22px] font-semibold">{fmtEur(value)}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.1em] text-[#A6AAB2]">Ganancia</dt>
                <dd className="text-[22px] font-semibold" style={{ color: pnl >= 0 ? '#90EBD6' : '#FF8A8A' }}>{fmtSigned(pnl)}</dd>
                <dd className="text-[11px] text-[#A6AAB2]">{fmtPct(invested > 0 ? pnl / invested : null)}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.1em] text-[#A6AAB2]">Semana</dt>
                <dd className="text-[22px] font-semibold" style={{ color: !hasWeek ? '#A6AAB2' : week >= 0 ? '#90EBD6' : '#FF8A8A' }}>
                  {hasWeek ? fmtSigned(week) : '—'}
                </dd>
              </div>
            </dl>
          </header>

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

      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        {error && (
          <p role="alert" className="rounded-xl bg-[rgba(217,58,58,0.1)] p-3 text-sm text-[#B42C2C]">
            {error}
          </p>
        )}
        {tab === 'ahora' && <SummaryTab data={data} open={open} closed={closed} />}
        {tab === 'historico' && <OperationsTab data={data} onDelete={onDelete} />}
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
