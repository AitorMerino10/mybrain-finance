'use client'

import { useMemo, useState } from 'react'
import type { InvestmentData, Operation, PrivateEvent } from '@/lib/investments/types'
import { nativePrice, privateSummary, type GrantStatus, type Purchase } from '@/lib/investments/private'
import { useHidden } from '@/lib/investments/hidden'
import { FORM_LABEL, PrivateForm, PurchaseForm, type FormKind } from './PrivateForms'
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

  const sharesPct = s.sharesGain != null && s.cost > 0 ? s.sharesGain / s.cost : null
  const firstPrice = s.valuations.map((v) => v.priceEur).find(Boolean) ?? null
  const pricePct = s.last?.priceEur && firstPrice && s.valuations.length > 1 ? s.last.priceEur / firstPrice - 1 : null
  const unlockedPct = s.granted > 0 ? 1 - s.locked / s.granted : null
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
        <CardTitle right={s.last ? <span className="text-xs text-[#5E636E]">Precio del {fmtDate(s.last.date)}</span> : null}>{company.name}</CardTitle>
        {hidden ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Stat label="Mis acciones: ganancia sobre lo que pagué" value={fmtPct(sharesPct)} color={toneOf(sharesPct)} />
            <Stat label="Opciones ya desbloqueadas" value={fmtShare(unlockedPct, 0)} />
            {pricePct != null && <Stat label="Precio desde la primera valoración" value={fmtPct(pricePct)} color={toneOf(pricePct)} />}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Stat label="Mis acciones valen hoy" value={fmtEur(s.sharesValue)} sub={s.held > 0 ? `${fmtNum(s.held)} acciones` : 'Aún no tienes acciones'} />
            <Stat label="He pagado" value={fmtEur(s.cost)} sub={s.held > 0 && s.cost > 0 ? `${fmtMoney(s.cost / s.held)} por acción de media` : undefined} />
            <Stat
              label="Ganaría si vendiese hoy"
              value={s.price == null ? '—' : fmtSigned(s.sharesGain)}
              color={s.price == null ? undefined : toneOf(s.sharesGain)}
              sub={s.price == null ? 'Falta el precio de la acción' : `${fmtPct(sharesPct)}, antes de impuestos`}
            />
            <Stat
              label="Precio de la acción"
              value={s.last ? fmtMoney(s.lastPrice ?? s.price, s.lastPrice != null ? s.last.currency : 'EUR') : '—'}
              sub={s.last && s.last.currency !== 'EUR' && s.price != null ? `${fmtMoney(Math.round(s.price * 100) / 100)} al último cambio` : s.last?.round ?? undefined}
            />
          </div>
        )}
        {s.missingQty && (
          <p className="mt-3 rounded-xl bg-[rgba(230,160,30,0.12)] p-3 text-[12.5px] text-[#6B4700]">
            A alguna compra le falta el nº de acciones, así que no se puede calcular lo que vale.{!readOnly && ' Edítala abajo para completarlo.'}
          </p>
        )}
        {!readOnly && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(FORM_LABEL) as FormKind[]).map((k) => (
              <button key={k} type="button" onClick={() => openForm(k)} className="h-9 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-3.5 text-[12.5px] hover:bg-[#F7F7F5]">
                + {FORM_LABEL[k]}
              </button>
            ))}
          </div>
        )}
      </Card>

      {!hidden && s.grants.length > 0 && <UnlockPlanCard summary={s} priceLabel={fmtMoney(s.lastPrice ?? s.price, s.lastPrice != null ? s.currency : 'EUR')} />}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Paquetes de opciones</CardTitle>
          {s.grants.length === 0 ? (
            <Empty>No hay opciones apuntadas.</Empty>
          ) : (
            <>
              <NextUnlock summary={s} hidden={hidden} />
              <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                {s.grants.map((g) => (
                  <GrantRow key={g.grant.id} g={g} hidden={hidden} onEdit={readOnly ? undefined : () => openForm('grant', g.grant)} />
                ))}
              </ul>
              <Legend />
              {!hidden && s.lockedGain > 0 && (
                <p className="mt-3 text-[12.5px] text-[#5E636E]">
                  Las {fmtNum(s.locked)} opciones bloqueadas te darían {fmtSigned(s.lockedGain)} si el precio siguiera igual cuando se desbloqueen todas.
                </p>
              )}
            </>
          )}
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardTitle>Mis compras</CardTitle>
            {s.purchases.length === 0 ? (
              <Empty>Aún no hay compras.</Empty>
            ) : (
              <ul className="divide-y divide-[rgba(18,20,24,0.08)]">
                {[...s.purchases].reverse().map((p) => (
                  <PurchaseRow
                    key={p.op.id}
                    p={p}
                    hidden={hidden}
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
            <CardTitle>Precio de la acción</CardTitle>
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

function NextUnlock({ summary: s, hidden }: { summary: ReturnType<typeof privateSummary>; hidden: boolean }) {
  // Oculto, el nº de opciones va escalado y puede quedar un resto que no es ninguna opción de verdad
  const available = hidden ? s.available / s.granted > 0.005 : s.available > 0
  if (!s.next && !available) return null
  return (
    <div className="mb-1 rounded-xl bg-[rgba(144,235,214,0.28)] p-3 text-[13px] text-[#0F5546]">
      {available && (
        <p className="font-medium">{hidden ? 'Hay opciones desbloqueadas sin comprar.' : `Ya puedes comprar ${fmtNum(s.available)} opciones: ganarías ${fmtSigned(s.availableGain)}.`}</p>
      )}
      {s.next && (
        <p>
          {hidden
            ? `Próximo desbloqueo: ${fmtDate(s.next.date)}.`
            : `El ${fmtDate(s.next.date)} se desbloquean ${fmtNum(s.next.shares)} más${s.next.costEur != null ? `. Comprarlas costaría unos ${fmtEur(s.next.costEur)}` : ''}.`}
        </p>
      )}
    </div>
  )
}

const BAR = { bought: C.mintDark, available: C.mint, locked: 'rgba(18,20,24,0.10)' }

function GrantRow({ g, hidden, onEdit }: { g: GrantStatus; hidden: boolean; onEdit?: () => void }) {
  const share = (n: number) => (g.total > 0 ? n / g.total : 0)
  return (
    <li className="py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-medium">Paquete de {g.grant.date.slice(0, 4)}</p>
          {!hidden && (
            <p className="text-[12.5px] text-[#3A3F48]">
              {fmtNum(g.total)} opciones a {fmtMoney(g.strike ?? g.strikeEur, g.strike != null ? g.grant.currency : 'EUR')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {g.pct != null && (
            <span className="text-right text-[13px] font-semibold" style={{ color: toneOf(g.pct) }}>
              {fmtPct(g.pct)}
              <span className="block text-[11px] font-normal text-[#5E636E]">sobre el precio de compra</span>
            </span>
          )}
          {onEdit && <EditButton onClick={onEdit} />}
        </div>
      </div>
      <div className="mt-2 flex h-2 gap-[2px] overflow-hidden rounded-full" aria-hidden>
        {(['bought', 'available', 'locked'] as const).map((k) => share(g[k]) > (hidden ? 0.005 : 0) && <span key={k} style={{ width: `${share(g[k]) * 100}%`, background: BAR[k] }} />)}
      </div>
      <p className="mt-1.5 text-[12.5px] text-[#3A3F48]">
        {hidden
          ? `Compradas ${fmtShare(share(g.bought), 0)} · sin comprar ${fmtShare(share(g.available), 0)} · bloqueadas ${fmtShare(share(g.locked), 0)}`
          : `Compradas ${fmtNum(g.bought)} · sin comprar ${fmtNum(g.available)} · bloqueadas ${fmtNum(g.locked)}`}
      </p>
      {g.next && (
        <p className="text-[12px] text-[#5E636E]">
          {hidden ? `Próximo desbloqueo el ${fmtDate(g.next.date)}` : `${fmtNum(g.next.shares)} más el ${fmtDate(g.next.date)}`}
          {g.end && `, todas el ${fmtDate(g.end)}`}
        </p>
      )}
      {g.grant.note && <p className="text-[12px] text-[#5E636E]">{g.grant.note}</p>}
    </li>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[rgba(18,20,24,0.08)] pt-3 text-[11.5px] text-[#5E636E]">
      {([['bought', 'Compradas'], ['available', 'Desbloqueadas sin comprar'], ['locked', 'Bloqueadas']] as const).map(([k, label]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: BAR[k] }} />
          {label}
        </span>
      ))}
    </div>
  )
}

function PurchaseRow({ p, hidden, onEdit }: { p: Purchase; hidden: boolean; onEdit?: () => void }) {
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
          {p.gainEur != null && (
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
                {fmtEur(l.costEur)} → {fmtEur(l.valueEur)}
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

function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-xl bg-[#F7F7F5] p-3">
      <p className="text-[11px] text-[#5E636E]">{label}</p>
      <p className="mt-0.5 text-[18px] font-semibold" style={{ fontFamily: DISPLAY, color: color ?? C.ink }}>{value}</p>
      {sub && <p className="text-[11.5px] text-[#5E636E]">{sub}</p>}
    </div>
  )
}
