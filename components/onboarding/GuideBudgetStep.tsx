'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getCategoriesByType, getSubcategoriesByCategories } from '@/lib/categories'
import {
  budgetTypeAppliesTo,
  createBudgetType,
  getBudgetTypes,
  getSubcategoryBudgetDefaults,
  saveUserBudgetVersion,
  upsertSubcategoryBudgetDefault,
  type BudgetType,
} from '@/lib/budgets'
import { saveBudgetPlan } from '@/lib/budget-plans'
import { currentMonthKey, formatMoney, lastCompleteMonths, parseNumber } from '@/lib/budget-calculator'
import { acceptPartidas, findPartida, normalizeName, PARTIDA_TEMPLATES, suggestPartidaKey, verticalEmoji, type PartidaKey } from '@/lib/starter-templates'
import { AddName, amountInput, Explain, Footer, useLoad, useSaving, Waiting, type StepProps } from './guide-ui'

type Row = { key: string; name: string; emoji: string; purpose: string; annual: boolean; type?: BudgetType; template?: PartidaKey }
type Sub = { id: string; name: string; vertical: string }

export function BudgetStep(props: StepProps) {
  const { idFamily, idUser } = props
  const { data, failed } = useLoad(async () => {
    const [types, categories, defaults] = await Promise.all([
      ownTypes(idFamily, idUser),
      getCategoriesByType(supabase, idFamily, 'Expense'),
      getSubcategoryBudgetDefaults(supabase, idFamily),
    ])
    const grouped = await getSubcategoriesByCategories(supabase, categories.map((item) => item.id_category))
    // Si la familia ya tiene partidas, se usan las suyas en vez de sugerir otras
    const rows: Row[] =
      types.length > 0
        ? types.map((type) => ({ key: type.id_budget_type, name: type.ds_budget_type, emoji: '📁', purpose: '', annual: type.ds_periodicity === 'annual', type }))
        : PARTIDA_TEMPLATES.map((item) => ({ key: item.key, name: item.name, emoji: item.emoji, purpose: item.purpose, annual: item.periodicity === 'annual', template: item.key }))
    const saved = new Map(defaults.map((item) => [item.id_subcategory, item.id_budget_type]))
    const subs: Sub[] = []
    const assigned: Record<string, string> = {}
    for (const category of categories)
      for (const sub of grouped[category.id_category]) {
        subs.push({ id: sub.id_subcategory, name: sub.ds_subcategory, vertical: `${verticalEmoji(category)} ${category.ds_category}` })
        const suggestion = suggestPartidaKey(category.ds_category, sub.ds_subcategory)?.key
        const current = rows.find((row) => row.key === saved.get(sub.id_subcategory))
        const suggested = suggestion && (types.length > 0 ? rows.find((row) => row.key === findPartida(types, suggestion)?.id_budget_type) : rows.find((row) => row.key === suggestion))
        assigned[sub.id_subcategory] = (current ?? suggested)?.key ?? ''
      }
    return { rows, subs, assigned }
  })
  return data ? <BudgetForm {...props} {...data} /> : <Waiting failed={failed} />
}

const ownTypes = async (idFamily: string, idUser: string) =>
  (await getBudgetTypes(supabase, idFamily)).filter((type) => type.id_family === idFamily && budgetTypeAppliesTo(type, idUser))

function BudgetForm({ idFamily, idUser, onSaved, onSkip, rows: initialRows, subs, assigned }: StepProps & { rows: Row[]; subs: Sub[]; assigned: Record<string, string> }) {
  const [allRows, setAllRows] = useState(initialRows)
  const [chosen, setChosen] = useState(assigned)
  /** Partidas que no quiere: lo que iba en ellas se queda sin partida */
  const [off, setOff] = useState<string[]>([])
  const [income, setIncome] = useState('')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<string | null>(null)
  const { busy, error, save } = useSaving()

  const rows = allRows.filter((row) => !off.includes(row.key))
  const assign = Object.fromEntries(Object.entries(chosen).map(([idSub, key]) => [idSub, off.includes(key) ? '' : key]))
  const amountOf = (key: string) => Math.round(parseNumber(amounts[key]) * 100) / 100
  const incomeValue = Math.round(parseNumber(income) * 100) / 100
  const monthly = rows.reduce((sum, row) => sum + (row.annual ? amountOf(row.key) / 12 : amountOf(row.key)), 0)
  const left = incomeValue - monthly
  const orphans = subs.filter((sub) => !assign[sub.id])
  const move = (idSub: string, key: string) => setChosen((all) => ({ ...all, [idSub]: key }))
  const toggle = (key: string) => setOff((all) => (all.includes(key) ? all.filter((item) => item !== key) : [...all, key]))

  const saveAll = () =>
    save(async () => {
      // Todo se puede repetir sin duplicar: si algo falla a medias, basta con volver a pulsar
      let types = await ownTypes(idFamily, idUser)
      const templates = rows.flatMap((row) => (row.template && !findPartida(types, row.template) ? [row.template] : []))
      if (templates.length > 0) {
        await acceptPartidas(supabase, idFamily, templates)
        types = await ownTypes(idFamily, idUser)
      }
      const typeOf = new Map<string, string>()
      for (const row of rows) {
        const type =
          row.type ??
          (row.template ? findPartida(types, row.template) : types.find((item) => normalizeName(item.ds_budget_type) === normalizeName(row.name))) ??
          (row.template ? null : await createBudgetType(supabase, { idFamily, name: row.name, periodicity: row.annual ? 'annual' : 'monthly' }))
        if (!type) throw new Error(`No se pudo crear la partida «${row.name}». Inténtalo de nuevo.`)
        typeOf.set(row.key, type.id_budget_type)
      }

      const saved = new Map((await getSubcategoryBudgetDefaults(supabase, idFamily)).map((item) => [item.id_subcategory, item.id_budget_type]))
      for (const sub of subs) {
        const target = typeOf.get(assign[sub.id])
        if (target && saved.get(sub.id) !== target) await upsertSubcategoryBudgetDefault(supabase, { idFamily, idSubcategory: sub.id, idBudgetType: target })
      }

      const startMonth = `${currentMonthKey()}-01`
      const withAmount = rows.filter((row) => amountOf(row.key) > 0)
      // El plan es lo que abre luego la calculadora: así encuentra los ingresos y los importes
      await saveBudgetPlan(supabase, {
        idFamily,
        idUser,
        startMonth,
        plan: {
          version: 1,
          period: lastCompleteMonths(12),
          method: 'avg',
          planMonths: '12',
          recurring: [{ id: crypto.randomUUID(), name: 'Ingresos del mes', amount: incomeValue > 0 ? String(incomeValue) : '', months: '' }],
          annualIncomes: [],
          bonuses: [],
          assignments: {},
          groupOverrides: {},
          directAmounts: {},
          manualAmounts: Object.fromEntries(withAmount.map((row) => [typeOf.get(row.key)!, String(amountOf(row.key))])),
          savingsMode: 'percent',
          savingsValue: '10',
          endMonth: '',
        },
      })
      for (const row of withAmount) await saveUserBudgetVersion(supabase, { idFamily, idUser, idBudgetType: typeOf.get(row.key)!, amount: amountOf(row.key), startMonth })
      await onSaved()
    }, 'No se pudo guardar. Inténtalo de nuevo.')

  return (
    <>
      <Explain>
        Una <strong>partida</strong> es una bolsa de dinero con un fin. Cada subvertical va a una partida: si apuntas una cena, se descuenta sola de <strong>Vida</strong>.
        <span className="mt-2 block">
          <strong>Nada es definitivo.</strong> Las de abajo son ideas: quita las que no quieras, crea las tuyas y cámbialas cuando te apetezca.
        </span>
      </Explain>

      <label className="flex items-center gap-3 rounded-2xl bg-slate-900 p-4 text-white">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">¿Cuánto ingresas al mes?</span>
          <span className="block text-xs text-white/70">Lo que te llega, ya sin impuestos</span>
        </span>
        <AmountInput value={income} onChange={setIncome} label="Ingresos al mes, en euros" dark />
        <span className="text-sm text-white/70">€</span>
      </label>

      <h2 className="mb-2 mt-6 font-semibold text-gray-900">¿Cómo lo repartes?</h2>
      <p className="mb-3 text-sm text-gray-600">Toca una partida para quitarla o volver a ponerla.</p>
      <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        {allRows.map((row) => {
          const on = !off.includes(row.key)
          return (
          <li key={row.key} className={`rounded-2xl border-2 p-3.5 transition-colors ${on ? 'border-[#0d9488]/40 bg-white' : 'border-gray-100 bg-gray-50'}`}>
            <div className="flex items-center gap-2">
              <button type="button" role="checkbox" aria-checked={on} aria-label={`Usar la partida ${row.name}`} disabled={busy} onClick={() => toggle(row.key)} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left">
                <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${on ? 'bg-[#0d9488] text-white' : 'border-2 border-gray-300'}`}>
                  {on ? '✓' : ''}
                </span>
                <span className={`text-2xl ${on ? '' : 'opacity-40'}`} aria-hidden>
                  {row.emoji}
                </span>
                <span className={`min-w-0 break-words font-semibold ${on ? 'text-gray-900' : 'text-gray-500'}`}>{row.name}</span>
              </button>
              {on && <span className="flex shrink-0 items-baseline gap-1.5">
                <AmountInput value={amounts[row.key] ?? ''} onChange={(value) => setAmounts((all) => ({ ...all, [row.key]: value }))} label={`${row.name}, euros ${row.annual ? 'al año' : 'al mes'}`} />
                <span className="w-10 text-xs text-gray-500">{row.annual ? '€/año' : '€/mes'}</span>
              </span>}
            </div>
            {row.purpose && <p className="mt-2 text-sm leading-snug text-gray-600">{row.purpose}</p>}
            {on && <Content row={row} rows={rows} subs={subs} assign={assign} open={editing === row.key} onToggle={() => setEditing(editing === row.key ? null : row.key)} onMove={move} />}
          </li>
          )
        })}
      </ul>

      {orphans.length > 0 && (
        <div className="mt-3 rounded-2xl bg-amber-50 p-3.5">
          <p className="mb-2 text-sm font-semibold text-amber-900">Se han quedado sin partida. Toca para elegir una, o déjalas para luego:</p>
          <div className="flex flex-wrap gap-2">
            {orphans.map((sub) => (
              <MoveChip key={sub.id} sub={sub} current="" rows={rows} onMove={move} />
            ))}
          </div>
        </div>
      )}

      <NewPartida
        exists={(name) => allRows.some((row) => normalizeName(row.name) === normalizeName(name))}
        onCreate={(name, annual) => {
          const key = crypto.randomUUID()
          setAllRows((all) => [...all, { key, name, emoji: '📁', purpose: '', annual }])
          setEditing(key)
        }}
      />
      <div className="mb-2 mt-4 rounded-2xl border border-gray-200 p-4 text-sm leading-relaxed text-gray-700">
        <p className="font-semibold text-gray-900">🧮 ¿No sabes qué importe poner?</p>
        <p className="mt-1">
          Pon algo a ojo. Luego, en <strong>Configuración › Presupuestos</strong>, tienes una calculadora más detallada: calcula cada partida con tus gastos pasados o con lo que estimes en cada subvertical.
        </p>
      </div>

      <Footer
        label="Guardar presupuesto"
        onClick={saveAll}
        disabled={!rows.some((row) => amountOf(row.key) > 0)}
        busy={busy}
        error={error}
        onSkip={onSkip}
        note={
          monthly > 0 && (
            <div className="mb-3 flex justify-between gap-3 border-t border-gray-100 pt-3 text-sm">
              <span className="text-gray-600">Repartes {formatMoney(monthly)} al mes</span>
              {incomeValue > 0 && (
                <span className={`font-semibold ${left < 0 ? 'text-red-700' : 'text-[#0d9488]'}`}>{left < 0 ? `Te pasas ${formatMoney(-left)}` : `Ahorras ${formatMoney(left)}`}</span>
              )}
            </div>
          )
        }
      />
    </>
  )
}

function AmountInput({ value, onChange, label, dark = false }: { value: string; onChange: (value: string) => void; label: string; dark?: boolean }) {
  return (
    <input
      inputMode="decimal"
      value={value}
      onChange={(event) => onChange(amountInput(event.target.value))}
      placeholder="0"
      aria-label={label}
      className={`importe-grande h-11 w-24 rounded-lg sm:w-28 px-2 text-right text-xl font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0d9488] ${
        dark ? 'bg-white/10 text-white placeholder:text-white/40' : 'bg-gray-100 text-gray-900 placeholder:text-gray-400'
      }`}
    />
  )
}

/** Qué verticales y subverticales se descuentan de la partida */
function Content({ row, rows, subs, assign, open, onToggle, onMove }: { row: Row; rows: Row[]; subs: Sub[]; assign: Record<string, string>; open: boolean; onToggle: () => void; onMove: (idSub: string, key: string) => void }) {
  const inside = subs.filter((sub) => assign[sub.id] === row.key)
  const others = subs.filter((sub) => assign[sub.id] !== row.key)
  const groups = Array.from(new Set(inside.map((sub) => sub.vertical)))
  return (
    <div className="mt-3 rounded-xl bg-gray-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-gray-500">Se descuenta de aquí</p>
        <button type="button" onClick={onToggle} aria-label={open ? `Terminar de cambiar ${row.name}` : `Cambiar lo que incluye ${row.name}`} className="-my-2 min-h-[40px] text-sm font-semibold text-[#0d9488]">
          {open ? 'Listo' : 'Cambiar'}
        </button>
      </div>
      {inside.length === 0 && <p className="mt-1 text-sm text-gray-500">Nada todavía.</p>}
      <div className="mt-1.5 space-y-1.5">
        {groups.map((vertical) => {
          const list = inside.filter((sub) => sub.vertical === vertical)
          return open ? (
            <div key={vertical}>
              <p className="mb-1.5 text-sm font-medium text-gray-900">{vertical}</p>
              <div className="flex flex-wrap gap-2">
                {list.map((sub) => (
                  <MoveChip key={sub.id} sub={sub} current={row.key} rows={rows} onMove={onMove} />
                ))}
              </div>
            </div>
          ) : (
            <p key={vertical} className="text-sm leading-snug text-gray-600">
              <span className="font-medium text-gray-900">{vertical}</span> › {list.map((sub) => sub.name).join(', ')}
            </p>
          )
        })}
      </div>
      {open && (
        <>
          {others.length > 0 && (
            <label className="relative mt-3 inline-flex min-h-[40px] items-center rounded-full border border-dashed border-[#0d9488] px-3.5 text-sm font-semibold text-[#0d9488]">
              + Traer una subvertical
              <select aria-label={`Traer una subvertical a ${row.name}`} value="" onChange={(event) => onMove(event.target.value, row.key)} className="absolute inset-0 w-full cursor-pointer opacity-0">
                <option value="" disabled>
                  Elige
                </option>
                {others.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.vertical} › {sub.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {inside.length > 0 && <p className="mt-2 text-xs text-gray-500">Toca una subvertical para pasarla a otra partida.</p>}
        </>
      )}
    </div>
  )
}

/** Subvertical que se toca para cambiarla de partida, con el selector del propio móvil */
function MoveChip({ sub, current, rows, onMove }: { sub: Sub; current: string; rows: Row[]; onMove: (idSub: string, key: string) => void }) {
  return (
    <label className="relative inline-flex min-h-[40px] items-center gap-1 rounded-full bg-white px-3.5 text-sm font-medium text-gray-800 ring-1 ring-inset ring-gray-200">
      {current ? sub.name : `${sub.vertical} › ${sub.name}`}
      <span aria-hidden className="text-gray-400">
        ▾
      </span>
      <select aria-label={`Partida de ${sub.name}`} value={current} onChange={(event) => onMove(sub.id, event.target.value)} className="absolute inset-0 w-full cursor-pointer opacity-0">
        {!current && (
          <option value="" disabled>
            Elige partida
          </option>
        )}
        {rows.map((row) => (
          <option key={row.key} value={row.key}>
            {row.name}
          </option>
        ))}
      </select>
    </label>
  )
}

function NewPartida({ exists, onCreate }: { exists: (name: string) => boolean; onCreate: (name: string, annual: boolean) => void }) {
  const [annual, setAnnual] = useState(false)
  return (
    <div className="mt-3 rounded-2xl border border-dashed border-gray-300 p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm text-gray-600">¿Te falta alguna?</span>
        <div className="flex rounded-full bg-gray-100 p-0.5" role="group" aria-label="Cada cuánto se renueva la partida nueva">
          {[false, true].map((value) => (
            <button key={String(value)} type="button" aria-pressed={annual === value} onClick={() => setAnnual(value)} className={`min-h-[36px] rounded-full px-3 text-xs font-semibold ${annual === value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
              {value ? 'Al año' : 'Al mes'}
            </button>
          ))}
        </div>
      </div>
      <AddName
        label="Crear otra partida"
        placeholder="Nombre, por ejemplo Hijos"
        className="w-full"
        onAdd={(name) => {
          if (exists(name)) return 'Ya tienes una partida con ese nombre.'
          onCreate(name, annual)
          return null
        }}
      />
    </div>
  )
}
