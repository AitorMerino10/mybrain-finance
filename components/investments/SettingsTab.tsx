'use client'

import { useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { InstrumentKind, InvestmentData } from '@/lib/investments/types'
import { addBroker, addKind, deleteBroker, deleteKind, updateBroker, updateKind } from '@/lib/investments/mutations'
import { Card, CardTitle, inputClass } from './ui'
import { HiddenSettingsCard } from './HiddenMode'
import { WidgetCard } from './WidgetCard'

/** Cómo se comporta cada tipo en los cálculos. */
export const BASE_LABEL: Record<InstrumentKind, string> = {
  stock: 'Acción (cotiza, con nº de títulos)',
  fund: 'Fondo de gestión activa',
  index_fund: 'Fondo indexado',
  etf: 'ETF',
  money_market: 'Monetario',
  fixed_income: 'Renta fija',
  cash_account: 'Cuenta remunerada (ingresos, retiradas e intereses)',
  unlisted: 'Empresa no cotizada (va a su pestaña propia)',
}
const BASES = Object.keys(BASE_LABEL) as InstrumentKind[]

type Row = { id: string | null; name: string; color: string; order: number; base?: InstrumentKind; uses: number }

export function SettingsTab({ data, userId }: { data: InvestmentData; userId: string }) {
  const brokerUses = (id: string) =>
    data.operations.filter((o) => o.broker === id).length + data.valuations.filter((v) => v.broker === id).length
  const kindUses = (id: string) => data.instruments.filter((i) => i.kindId === id).length

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ListEditor
        title="Brókers y bancos"
        hint="Dónde tienes tus inversiones. Aparecen al apuntar un movimiento y en el reparto por bróker."
        rows={data.brokers.map((b) => ({ id: b.id, name: b.name, color: b.color, order: b.order, uses: brokerUses(b.id) }))}
        onSave={async (r) => {
          const input = { name: r.name, color: r.color, order: r.order }
          if (r.id) await updateBroker(r.id, input)
          else await addBroker(userId, input)
        }}
        onDelete={(id) => deleteBroker(id)}
        usesLabel="movimientos"
      />
      <ListEditor
        title="Tipos de inversión"
        hint="Cómo clasificas tus inversiones. Sirven para filtrar y para el gráfico de reparto. «Se comporta como» dice cómo se calcula."
        withBase
        rows={data.kinds.map((k) => ({ id: k.id, name: k.name, color: k.color, order: k.order, base: k.base, uses: kindUses(k.id) }))}
        onSave={async (r) => {
          const input = { name: r.name, color: r.color, order: r.order, base: r.base ?? 'stock' }
          if (r.id) await updateKind(r.id, input)
          else await addKind(userId, input)
        }}
        onDelete={(id) => deleteKind(id)}
        usesLabel="inversiones"
      />
      <WidgetCard />
      <HiddenSettingsCard />
    </div>
  )
}

function ListEditor({
  title,
  hint,
  rows,
  withBase = false,
  onSave,
  onDelete,
  usesLabel,
}: {
  title: string
  hint: string
  rows: Row[]
  withBase?: boolean
  onSave: (r: Row) => Promise<void>
  onDelete: (id: string) => Promise<void>
  usesLabel: string
}) {
  const section = useSectionRefresh()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nextOrder = rows.reduce((m, r) => Math.max(m, r.order), 0) + 1

  const run = async (fn: () => Promise<void>) => {
    setError(null)
    try {
      await fn()
      section.refresh()
      return true
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se ha podido guardar.'
      setError(msg.includes('duplicate') ? 'Ya hay uno con ese nombre.' : msg.includes('foreign key') ? 'Está en uso: no se puede borrar.' : msg)
      return false
    }
  }

  const move = (index: number, dir: -1 | 1) => {
    const a = rows[index]
    const b = rows[index + dir]
    if (!a || !b) return
    run(async () => {
      await onSave({ ...a, order: b.order === a.order ? a.order + dir : b.order })
      await onSave({ ...b, order: a.order })
    })
  }

  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <p className="-mt-1 mb-3 text-[12.5px] text-[#5E636E]">{hint}</p>
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <EditableRow
            key={r.id}
            row={r}
            withBase={withBase}
            usesLabel={usesLabel}
            canUp={i > 0}
            canDown={i < rows.length - 1}
            onUp={() => move(i, -1)}
            onDown={() => move(i, 1)}
            onSave={(next) => run(() => onSave(next))}
            onDelete={() => {
              if (!r.id || !window.confirm(`¿Borrar «${r.name}»?`)) return
              run(() => onDelete(r.id!))
            }}
          />
        ))}
        {adding && (
          <EditableRow
            row={{ id: null, name: '', color: '#4C8DF6', order: nextOrder, base: withBase ? 'stock' : undefined, uses: 0 }}
            withBase={withBase}
            usesLabel={usesLabel}
            isNew
            onSave={async (next) => {
              const ok = await run(() => onSave(next))
              if (ok) setAdding(false)
              return ok
            }}
            onDelete={() => setAdding(false)}
          />
        )}
      </ul>
      {error && <p className="mt-2 text-sm text-[#A3442F]">{error}</p>}
      {!adding && (
        <button type="button" onClick={() => setAdding(true)} className="mt-3 h-9 rounded-full border border-[rgba(18,20,24,0.14)] bg-white px-4 text-[12.5px] hover:bg-[#F7F7F5]">
          + Añadir
        </button>
      )}
    </Card>
  )
}

function EditableRow({
  row,
  withBase,
  usesLabel,
  isNew = false,
  canUp = false,
  canDown = false,
  onUp,
  onDown,
  onSave,
  onDelete,
}: {
  row: Row
  withBase: boolean
  usesLabel: string
  isNew?: boolean
  canUp?: boolean
  canDown?: boolean
  onUp?: () => void
  onDown?: () => void
  onSave: (r: Row) => Promise<boolean>
  onDelete: () => void
}) {
  const [name, setName] = useState(row.name)
  const [color, setColor] = useState(row.color)
  const [base, setBase] = useState<InstrumentKind | undefined>(row.base)
  const [saving, setSaving] = useState(false)
  const dirty = isNew || name !== row.name || color.toLowerCase() !== row.color.toLowerCase() || base !== row.base

  const save = async () => {
    if (!name.trim()) return
    setSaving(true)
    await onSave({ ...row, name: name.trim(), color, base })
    setSaving(false)
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl bg-[#F7F7F5] p-2.5">
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label="Color"
          value={color}
          onChange={(e) => setColor(e.target.value.toUpperCase())}
          className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[rgba(18,20,24,0.14)] bg-white p-1"
        />
        <input className={`${inputClass} h-9 text-[14px]`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" autoFocus={isNew} />
        {!isNew && (
          <div className="flex shrink-0">
            <button type="button" aria-label="Subir" disabled={!canUp} onClick={onUp} className="h-9 w-8 rounded-lg text-[#5E636E] hover:bg-black/5 disabled:opacity-30">↑</button>
            <button type="button" aria-label="Bajar" disabled={!canDown} onClick={onDown} className="h-9 w-8 rounded-lg text-[#5E636E] hover:bg-black/5 disabled:opacity-30">↓</button>
          </div>
        )}
      </div>
      {withBase && (
        <label className="flex items-center gap-2 text-[12px] text-[#5E636E]">
          <span className="shrink-0">Se comporta como</span>
          <select className={`${inputClass} h-9 text-[13px]`} value={base} onChange={(e) => setBase(e.target.value as InstrumentKind)}>
            {BASES.map((b) => (
              <option key={b} value={b}>{BASE_LABEL[b]}</option>
            ))}
          </select>
        </label>
      )}
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <span className="text-[#5E636E]">{isNew ? 'Nuevo' : row.uses > 0 ? `${row.uses} ${usesLabel}` : `Sin ${usesLabel}`}</span>
        <span className="flex items-center gap-3">
          {(isNew || row.uses === 0) && (
            <button type="button" onClick={onDelete} className="text-[#A3442F] underline">
              {isNew ? 'Cancelar' : 'Borrar'}
            </button>
          )}
          {dirty && (
            <button type="button" disabled={saving || !name.trim()} onClick={save} className="h-8 rounded-full bg-[#0E1A2E] px-3.5 font-semibold text-white disabled:opacity-50">
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          )}
        </span>
      </div>
    </li>
  )
}
