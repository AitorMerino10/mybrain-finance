'use client'

import { useMemo, useState, type ReactNode } from 'react'
import type { InvestmentData, Operation, PrivateEvent } from '@/lib/investments/types'
import { nativePrice, privateSummary, type GrantStatus, type PrivateSummary, type Purchase } from '@/lib/investments/private'
import { useHidden } from '@/lib/investments/hidden'
import { PrivateForm, PurchaseForm, type FormKind } from './PrivateForms'
import { UnlockPlanCard } from './UnlockPlanCard'
import { C, Card, CardTitle, DISPLAY, Empty, Pill, ToggleChip, fmtDate, fmtEur, fmtNum, fmtPct, fmtShare, fmtSigned, toneOf } from './ui'

const fmtMoney = (n: number | null | undefined, currency = 'EUR') =>
  n == null ? '—' : new Intl.NumberFormat('es-ES', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(n)
const fmtBig = (n: number | null | undefined) =>
  n == null ? '—' : n >= 1e9 ? `${(n / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 2 })} mil M€` : n >= 1e6 ? `${(n / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 1 })} M€` : fmtEur(n)

export function PrivateTab({ data, userId, readOnly = false, onEditOperation }: { data: InvestmentData; userId: string; readOnly?: boolean; onEditOperation: (op: Operation) => void }) {
  const hidden = useHidden()
  const companies = data.instruments.filter((i) => i.kind === 'unlisted' && !i.isWatchlist)
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [form, setForm] = useState<FormKind | null>(null)
  const [editing, setEditing] = useState<PrivateEvent | null>(null)
  const [editingPurchase, setEditingPurchase] = useState<Operation | null>(null)
  const company = companies.find((c) => c.id === companyId) ?? companies[0]
  const s = useMemo(() => (company ? privateSummary(data, company.id) : null), [data, company])

  if (!company || !s) return <Empty>No hay empresas no cotizadas.{!readOnly && ' Crea una desde «Apuntar» con el tipo «Empresa no cotizada».'}</Empty>

  const openForm = (kind: FormKind, event: PrivateEvent | null = null) => {
    setEditing(event)
    setEditingPurchase(null)
    setForm(kind)
  }
  const close = () => {
    setForm(null)
    setEditing(null)
    setEditingPurchase(null)
  }
  const formProps = { company, data, summary: s, userId, onClose: close }

  return (
    <div className="flex flex-col gap-4">
      {companies.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {companies.map((c) => (
            <ToggleChip key={c.id} active={c.id === company.id} onClick={() => setCompanyId(c.id)}>
              {c.name}
            </ToggleChip>
          ))}
        </div>
      )}

      <Card>
        <CardTitle
          right={
            s.last ? (
              <span className="text-right text-xs text-[#5E636E]">
                {hidden ? 'Precio del' : `${fmtMoney(s.lastPrice ?? s.price, s.lastPrice != null ? s.currency : 'EUR')} por acción,`} {fmtDate(s.last.date)}
              </span>
            ) : null
          }
        >
          {company.name}
        </CardTitle>
        <Overview s={s} hidden={hidden} />
        {s.missingQty && (
          <p className="mt-3 rounded-xl bg-[rgba(230,160,30,0.12)] p-3 text-[12.5px] text-[#6B4700]">
            A alguna compra le falta el nº de acciones, así que no se puede calcular lo que vale.{!readOnly && ' Edítala abajo para completarlo.'}
          </p>
        )}
      </Card>

      {!hidden && <UnlockPlanCard summary={s} />}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle right={!readOnly && <AddButton onClick={() => openForm('exercise')}>Compra</AddButton>}>Mis compras</CardTitle>
          {s.purchases.length === 0 ? (
            <Empty>Aún no hay compras.</Empty>
          ) : (
            <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
              {[...s.purchases].reverse().map((p) => (
                <PurchaseRow
                  key={p.op.id}
                  p={p}
                  hidden={hidden}
                  showGain={s.purchases.length > 1}
                  onEdit={
                    readOnly
                      ? undefined
                      : () => {
                          if (p.lines.length === 0) return onEditOperation(p.op)
                          openForm('exercise')
                          setEditingPurchase(p.op)
                        }
                  }
                />
              ))}
            </ul>
          )}
          {!readOnly && (
            <p className="mt-2 text-[12px] text-[#5E636E]">
              ¿Acciones que no vienen de tus opciones?{' '}
              <button type="button" className="underline" onClick={() => openForm('buy')}>Apuntar compra</button> o{' '}
              <button type="button" className="underline" onClick={() => openForm('sell')}>venta</button>
            </p>
          )}
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardTitle right={!readOnly && <AddButton onClick={() => openForm('grant')}>Paquete</AddButton>}>Paquetes de opciones</CardTitle>
            {s.grants.length === 0 ? (
              <Empty>No hay opciones apuntadas.</Empty>
            ) : (
              <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                {s.grants.map((g) => (
                  <GrantRow key={g.grant.id} g={g} hidden={hidden} onEdit={readOnly ? undefined : () => openForm('grant', g.grant)} />
                ))}
              </ul>
            )}
          </Card>

          {s.sells.length > 0 && (
            <Card>
              <CardTitle>Mis ventas</CardTitle>
              <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                {[...s.sells].reverse().map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                    <p className="text-[13px] text-[#3A3F48]">
                      {fmtDate(o.date)}
                      {!hidden && ` · ${fmtNum(o.quantity)} acciones · ${fmtEur(o.amountEur, true)}`}
                    </p>
                    {!readOnly && <EditButton onClick={() => onEditOperation(o)} />}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardTitle right={!readOnly && <AddButton onClick={() => openForm('valuation')}>Precio</AddButton>}>Precio de la acción</CardTitle>
            {s.valuations.length === 0 ? (
              <Empty>Apunta el último precio para saber cuánto vale lo que tienes.</Empty>
            ) : (
              <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                {[...s.valuations].reverse().map((v, i, arr) => {
                  const older = arr[i + 1]
                  const [now, before] = [nativePrice(v), older ? nativePrice(older) : null]
                  const change = older && now && before && older.currency === v.currency ? now / before - 1 : older?.priceEur && v.priceEur ? v.priceEur / older.priceEur - 1 : null
                  return (
                    <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium">
                          {v.round ?? 'Valoración'} <span className="text-[12px] font-normal text-[#5E636E]">· {fmtDate(v.date)}</span>
                        </p>
                        {!hidden && (
                          <p className="text-[12.5px] text-[#3A3F48]">
                            {fmtMoney(now, v.currency)} por acción{v.companyValuationEur ? ` · empresa ${fmtBig(v.companyValuationEur)}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        {change != null && <span className="text-[13px] font-semibold" style={{ color: toneOf(change) }}>{fmtPct(change)}</span>}
                        {!readOnly && <EditButton onClick={() => openForm('valuation', v)} />}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {!readOnly && (
        <>
          <PrivateForm {...formProps} kind={form === 'exercise' ? null : form} editing={editing} />
          <PurchaseForm {...formProps} open={form === 'exercise'} editing={editingPurchase} />
        </>
      )}
    </div>
  )
}

/** Lo desbloqueado, lo que queda por desbloquear y todo junto: lo que vale y lo que cuesta. */
function Overview({ s, hidden }: { s: PrivateSummary; hidden: boolean }) {
  const value = (shares: number) => (s.price != null && !s.missingQty ? shares * s.price : null)
  // Oculto, el nº de opciones va escalado y puede quedar un resto que no es ninguna opción de verdad
  const hasAvailable = hidden ? s.available / s.granted > 0.005 : s.available > 0
  const hasLocked = s.locked > 0
  const unlocked = { shares: s.held + s.available, value: value(s.held + s.available), cost: s.availableCost != null ? s.cost + s.availableCost : null }
  const locked = { shares: s.locked, value: value(s.locked), cost: s.lockedCost }
  const total = {
    shares: unlocked.shares + locked.shares,
    value: value(unlocked.shares + locked.shares),
    cost: unlocked.cost != null && locked.cost != null ? unlocked.cost + locked.cost : null,
  }
  const share = total.shares > 0 ? unlocked.shares / total.shares : 0

  return (
    <div className="flex flex-col gap-2">
      <div className={`grid grid-cols-1 gap-2 ${hasLocked ? 'sm:grid-cols-2' : ''}`}>
        <Block title="Desbloqueado" color={C.mintDark} a={unlocked} hidden={hidden} costLabel={hasAvailable ? 'Me cuesta' : 'He pagado'}>
          {hasAvailable && (
            <p className="mt-2 border-t border-[rgba(18,20,24,0.08)] pt-2 text-[12.5px] text-[#3A3F48]">
              {hidden
                ? 'Hay opciones desbloqueadas sin comprar.'
                : `Ya he pagado ${fmtEur(s.cost)} por ${fmtNum(s.held)}. Me quedan ${fmtNum(s.available)} sin comprar, por ${fmtEur(s.availableCost)}.`}
            </p>
          )}
        </Block>
        {hasLocked && <Block title="Por desbloquear" color={C.mint} a={locked} hidden={hidden} costLabel="Pagaré" />}
      </div>
      {hasLocked && (
        <div className="rounded-xl border border-[rgba(18,20,24,0.10)] p-3.5">
          <Block title="Total" a={total} hidden={hidden} costLabel="Me cuesta" bare />
          <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full" aria-hidden>
            <span style={{ width: `${share * 100}%`, background: C.mintDark }} />
            <span className="flex-1" style={{ background: C.mint }} />
          </div>
          <p className="mt-1.5 text-[12px] text-[#5E636E]">{fmtShare(share, 0)} desbloqueado</p>
        </div>
      )}
      {!hidden && <p className="text-[12px] text-[#5E636E]">Al último precio y cambio conocidos, antes de impuestos.</p>}
    </div>
  )
}

function Block({
  title,
  color,
  a,
  hidden,
  costLabel,
  bare = false,
  children,
}: {
  title: string
  color?: string
  a: { shares: number; value: number | null; cost: number | null }
  hidden: boolean
  costLabel: string
  bare?: boolean
  children?: ReactNode
}) {
  const gain = a.value != null && a.cost != null ? a.value - a.cost : null
  const pct = gain != null && a.cost ? gain / a.cost : null
  return (
    <div className={bare ? '' : 'rounded-xl bg-[#F7F7F5] p-3.5'}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold">
          {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
          {title}
        </p>
        {!hidden && <span className="text-[12.5px] text-[#5E636E]">{fmtNum(a.shares)} acciones</span>}
      </div>
      {hidden ? (
        <p className="mt-1 text-[20px] font-semibold" style={{ fontFamily: DISPLAY, color: toneOf(pct) }}>
          {fmtPct(pct)} <span className="text-[12px] font-normal text-[#5E636E]">sobre lo que cuesta</span>
        </p>
      ) : (
        <dl className="mt-1.5 grid grid-cols-[1.15fr_1fr_1fr] gap-3">
          {(
            [
              ['Vale', fmtEur(a.value), C.ink],
              [costLabel, fmtEur(a.cost), C.ink],
              ['Beneficio', fmtSigned(gain), toneOf(gain)],
            ] as const
          ).map(([label, text, tone], i) => (
            <div key={label}>
              <dt className="text-[11.5px] text-[#5E636E]">{label}</dt>
              <dd className={`whitespace-nowrap font-semibold ${i === 0 ? 'text-[20px]' : 'text-[16px] leading-[30px]'}`} style={{ fontFamily: DISPLAY, color: tone }}>{text}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </div>
  )
}

function GrantRow({ g, hidden, onEdit }: { g: GrantStatus; hidden: boolean; onEdit?: () => void }) {
  const unlocked = g.total > 0 ? Math.max(g.vested, g.bought) / g.total : 0
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[14px] font-medium">Paquete de {g.grant.date.slice(0, 4)}</p>
        {!hidden && (
          <p className="text-[12.5px] text-[#3A3F48]">
            {fmtNum(g.total)} opciones a {fmtMoney(g.strike ?? g.strikeEur, g.strike != null ? g.grant.currency : 'EUR')}
          </p>
        )}
        <p className="text-[12px] text-[#5E636E]">
          {fmtShare(unlocked, 0)} desbloqueado{g.locked > 0 && g.end ? `, todo el ${fmtDate(g.end)}` : ''}
        </p>
        {g.grant.note && <p className="text-[12px] text-[#5E636E]">{g.grant.note}</p>}
      </div>
      {onEdit && <EditButton onClick={onEdit} />}
    </li>
  )
}

/** `showGain`: con una sola compra, el beneficio ya está en el resumen de arriba. */
function PurchaseRow({ p, hidden, showGain, onEdit }: { p: Purchase; hidden: boolean; showGain: boolean; onEdit?: () => void }) {
  const { op } = p
  const pct = p.gainEur != null && op.amountEur > 0 ? p.gainEur / op.amountEur : null
  const hasTax = op.benefitInKindEur != null || op.benefitTaxEur != null || Boolean(op.taxNote)
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-medium">
            {fmtDate(op.date)}
            {op.isDateApprox && <span className="ml-1.5 text-[12px] font-normal text-[#5E636E]">fecha aproximada</span>}
          </p>
          {!hidden && (
            <p className="text-[12.5px] text-[#3A3F48]">
              {op.quantity != null ? `${fmtNum(op.quantity)} acciones` : 'Nº de acciones sin apuntar'} · pagado {fmtEur(op.amountEur, true)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {showGain && p.gainEur != null && (
            <span className="text-right text-[14px] font-semibold" style={{ fontFamily: DISPLAY, color: toneOf(p.gainEur) }}>
              {!hidden && fmtSigned(p.gainEur)}
              <span className="block text-[11.5px] font-medium">{fmtPct(pct)}</span>
            </span>
          )}
          {onEdit && <EditButton onClick={onEdit} />}
        </div>
      </div>
      {!hidden && p.lines.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 text-[12.5px] text-[#3A3F48]">
          {p.lines.map((l) => (
            <li key={l.event.id} className="flex justify-between gap-3">
              <span>
                {l.grant ? `Paquete de ${l.grant.date.slice(0, 4)}: ` : ''}
                {fmtNum(l.event.shares)} a {fmtMoney(nativePrice(l.event), l.event.currency)}
              </span>
              <span className="shrink-0 tabular-nums">
                {fmtEur(l.costEur, true)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!hidden && hasTax && (
        <div className="mt-2.5 rounded-xl bg-[#F7F7F5] p-3 text-[12.5px] text-[#3A3F48]">
          <div className="mb-1.5"><Pill>Impuestos</Pill></div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
            <dt>Ganancia en especie</dt>
            <dd className="text-right font-medium tabular-nums">{fmtEur(op.benefitInKindEur, true)}</dd>
            <dt>Impuestos pagados</dt>
            <dd className="text-right font-medium tabular-nums">{op.benefitTaxEur != null ? fmtEur(op.benefitTaxEur, true) : 'Sin apuntar'}</dd>
          </dl>
          {op.taxNote && <p className="mt-1.5 text-[12px] text-[#5E636E]">{op.taxNote}</p>}
        </div>
      )}
      {op.note && <p className="mt-1.5 text-[12px] text-[#5E636E]">{op.note}</p>}
    </li>
  )
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="text-[12px] text-[#5E636E] underline" onClick={onClick}>
      Editar
    </button>
  )
}

function AddButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="h-9 shrink-0 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-3.5 text-[12.5px] hover:bg-[#F7F7F5]">
      + {children}
    </button>
  )
}
