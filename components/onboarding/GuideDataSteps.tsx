'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getCategoriesByType, getSubcategoriesByCategories, getTransactionTypeId, type Category, type Subcategory } from '@/lib/categories'
import { budgetTypeAppliesTo, getBudgetTypes, getSubcategoryBudgetDefaults, saveUserBudgetVersion, type BudgetType } from '@/lib/budgets'
import { currentMonthKey, formatMoney, parseNumber } from '@/lib/budget-calculator'
import { getCurrentMonthYear, getTodayISOString } from '@/lib/date-utils'
import { createTag, getTagsByFamily } from '@/lib/tags'
import { createTransaction } from '@/lib/transactions'
import { acceptPartidas, createVertical, findPartida, missingVerticalTemplates, PARTIDA_TEMPLATES, verticalEmoji, type PartidaKey } from '@/lib/starter-templates'
import { Chip, Footer, useSaving, type StepProps } from './guide-ui'

/** Lee lo que necesita el paso al abrirlo */
function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    load().then(
      (value) => alive && setData(value),
      () => alive && setFailed(true)
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { data, failed }
}

const Waiting = ({ failed }: { failed: boolean }) => (
  <p className="py-10 text-center text-gray-500">{failed ? 'No se ha podido cargar. Sal de la guía y vuelve a entrar.' : 'Cargando…'}</p>
)

const amountInput = (value: string) => value.replace(/[^\d.,]/g, '')

/* ---------- 1. Verticales ---------- */

export function VerticalsStep({ idFamily, onSaved, onSkip }: StepProps) {
  const { data: existing, failed } = useLoad(() => getCategoriesByType(supabase, idFamily, 'Expense'))
  const [removed, setRemoved] = useState<string[]>([])
  const { busy, error, save } = useSaving()
  if (!existing) return <Waiting failed={failed} />

  const templates = missingVerticalTemplates(existing.map((item) => item.ds_category))
  const chosen = templates.filter((item) => !removed.includes(item.key))
  const accept = () =>
    save(async () => {
      // Se vuelve a leer: si antes se quedó a medias, no se repiten las ya creadas
      const names = (await getCategoriesByType(supabase, idFamily, 'Expense')).map((item) => item.ds_category)
      const missing = missingVerticalTemplates(names).map((item) => item.key)
      for (const item of chosen.filter((template) => missing.includes(template.key)))
        await createVertical(supabase, { idFamily, name: item.name, emoji: item.emoji, type: 'Expense', subs: item.subs.map((sub) => sub.name) })
      await onSaved()
    }, 'No se pudieron añadir. Inténtalo de nuevo.')

  return (
    <>
      <ul className="grid grid-cols-2 gap-2.5">
        {templates.map((item) => {
          const on = !removed.includes(item.key)
          return (
            <li key={item.key}>
              <button
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() => setRemoved((list) => (on ? [...list, item.key] : list.filter((key) => key !== item.key)))}
                className={`relative h-full w-full rounded-2xl border-2 p-3 text-left transition-colors ${on ? 'border-[#0d9488] bg-[#90EBD6]/15' : 'border-gray-200 opacity-50'}`}
              >
                <span className="text-2xl" aria-hidden>
                  {item.emoji}
                </span>
                <span aria-hidden className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full text-xs ${on ? 'bg-[#0d9488] text-white' : 'border border-gray-300'}`}>
                  {on ? '✓' : ''}
                </span>
                <span className="block font-semibold text-gray-900">{item.name}</span>
                <span className="line-clamp-2 text-xs leading-snug text-gray-500">{item.subs.map((sub) => sub.name).join(', ')}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <Footer
        label={chosen.length === 1 ? 'Añadir 1' : `Añadir ${chosen.length}`}
        onClick={accept}
        disabled={chosen.length === 0}
        busy={busy}
        error={error}
        onSkip={onSkip}
      />
    </>
  )
}

/* ---------- 2. Presupuesto ---------- */

const SHORT_PURPOSE: Record<PartidaKey, string> = {
  fixed: 'Alquiler, luz, wifi…',
  necessary: 'Súper, gasolina…',
  life: 'Comer fuera, ropa…',
  travel: 'Vuelos, hoteles…',
}

export function BudgetStep({ idFamily, idUser, onSaved, onSkip }: StepProps) {
  const ownTypes = async () => (await getBudgetTypes(supabase, idFamily)).filter((type) => type.id_family === idFamily && budgetTypeAppliesTo(type, idUser))
  const { data: types, failed } = useLoad(ownTypes)
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const { busy, error, save } = useSaving()
  if (!types) return <Waiting failed={failed} />

  // Si la familia ya tiene partidas, se usan las suyas en vez de sugerir otras
  const rows =
    types.length > 0
      ? types.map((type) => ({ id: type.id_budget_type, name: type.ds_budget_type, emoji: '📁', text: '', annual: type.ds_periodicity === 'annual' }))
      : PARTIDA_TEMPLATES.map((item) => ({ id: item.key as string, name: item.name, emoji: item.emoji, text: SHORT_PURPOSE[item.key], annual: item.periodicity === 'annual' }))
  const amountOf = (id: string) => parseNumber(amounts[id])
  const monthly = rows.filter((row) => !row.annual).reduce((sum, row) => sum + amountOf(row.id), 0)

  const saveBudget = () =>
    save(async () => {
      if (types.length === 0) await acceptPartidas(supabase, idFamily, PARTIDA_TEMPLATES.map((item) => item.key))
      const current = types.length > 0 ? types : await ownTypes()
      for (const row of rows) {
        const amount = amountOf(row.id)
        const type = types.length > 0 ? types.find((item) => item.id_budget_type === row.id) : findPartida(current, row.id as PartidaKey)
        if (amount <= 0) continue
        if (!type) throw new Error(`No se pudo crear la partida «${row.name}». Inténtalo de nuevo.`)
        await saveUserBudgetVersion(supabase, { idFamily, idUser, idBudgetType: type.id_budget_type, amount, startMonth: `${currentMonthKey()}-01` })
      }
      await onSaved()
    }, 'No se pudo guardar. Inténtalo de nuevo.')

  return (
    <>
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li key={row.id}>
            <label className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 focus-within:border-[#0d9488]">
              <span className="text-2xl" aria-hidden>
                {row.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-gray-900">{row.name}</span>
                {row.text && <span className="block truncate text-xs text-gray-500">{row.text}</span>}
              </span>
              <input
                inputMode="decimal"
                value={amounts[row.id] ?? ''}
                onChange={(event) => setAmounts((all) => ({ ...all, [row.id]: amountInput(event.target.value) }))}
                placeholder="0"
                aria-label={`${row.name}, euros ${row.annual ? 'al año' : 'al mes'}`}
                className="w-20 bg-transparent text-right importe-grande text-xl font-semibold tabular-nums text-gray-900 placeholder:text-gray-300 focus:outline-none"
              />
              <span className="w-11 text-xs text-gray-500">{row.annual ? '€/año' : '€/mes'}</span>
            </label>
          </li>
        ))}
      </ul>
      {monthly > 0 && <p className="mt-3 text-right text-sm text-gray-600">Al mes: {formatMoney(monthly, Number.isInteger(monthly) ? 0 : 2)}</p>}
      <Footer label="Guardar presupuesto" onClick={saveBudget} disabled={!rows.some((row) => amountOf(row.id) > 0)} busy={busy} error={error} onSkip={onSkip} />
    </>
  )
}

/* ---------- 3. Tag ---------- */

export function TagStep({ idFamily, onSaved, onSkip }: StepProps) {
  const [name, setName] = useState('')
  const { busy, error, save } = useSaving()
  const create = () =>
    save(async () => {
      try {
        await createTag(supabase, { ds_tag: name.trim(), id_family: idFamily })
      } catch {
        throw new Error('No se pudo crear la tag. Inténtalo de nuevo.')
      }
      await onSaved()
    }, 'No se pudo crear la tag. Inténtalo de nuevo.')
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {['Viaje de verano', 'Boda', 'Reforma', 'Cumpleaños'].map((idea) => (
          <Chip key={idea} on={name === idea} onClick={() => setName(idea)}>
            {idea}
          </Chip>
        ))}
      </div>
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={60}
        aria-label="Nombre de la tag"
        placeholder="O escribe la tuya"
        className="mt-3 min-h-[52px] w-full rounded-2xl border border-gray-200 px-4 text-base text-gray-900 focus:border-[#0d9488] focus:outline-none"
      />
      <Footer label="Crear tag" onClick={create} disabled={!name.trim()} busy={busy} error={error} onSkip={onSkip} />
    </>
  )
}

/* ---------- 4. Gasto ---------- */

type ExpenseData = {
  idType: string
  categories: Category[]
  subs: Record<string, Subcategory[]>
  types: BudgetType[]
  defaults: Map<string, string>
  tags: Array<{ id_tag: string; ds_tag: string }>
}

export function ExpenseStep({ idFamily, idUser, onSaved, onSkip }: StepProps) {
  const { data, failed } = useLoad<ExpenseData>(async () => {
    const [idType, categories, types, defaults, tags] = await Promise.all([
      getTransactionTypeId(supabase, 'Expense'),
      getCategoriesByType(supabase, idFamily, 'Expense'),
      getBudgetTypes(supabase, idFamily),
      getSubcategoryBudgetDefaults(supabase, idFamily),
      getTagsByFamily(supabase, idFamily),
    ])
    if (!idType) throw new Error('Sin tipo de gasto')
    const subs = await getSubcategoriesByCategories(supabase, categories.map((item) => item.id_category))
    return {
      idType,
      categories: categories.filter((item) => subs[item.id_category]?.length > 0),
      subs,
      types: types.filter((type) => budgetTypeAppliesTo(type, idUser)),
      defaults: new Map(defaults.map((item) => [item.id_subcategory, item.id_budget_type])),
      tags: tags.filter((tag) => !tag.is_hidden),
    }
  })
  const [amount, setAmount] = useState('')
  const [idCategory, setIdCategory] = useState<string | null>(null)
  const [idSub, setIdSub] = useState<string | null>(null)
  const [pickedType, setPickedType] = useState<string | null>(null)
  const [pickedTag, setPickedTag] = useState<string | null>(null)
  const [savedPartial, setSavedPartial] = useState(false)
  const { busy, error, setError, save } = useSaving()
  if (!data) return <Waiting failed={failed} />

  if (data.categories.length === 0 || data.tags.length === 0) {
    return (
      <>
        <p className="rounded-2xl bg-amber-50 p-4 text-amber-900">Antes necesitas {data.categories.length === 0 ? 'una vertical con subverticales' : 'una tag'}. Vuelve atrás con la flecha.</p>
        <Footer label="Omitir este paso" onClick={onSkip} />
      </>
    )
  }

  const suggested = data.types.find((type) => type.id_budget_type === (idSub ? data.defaults.get(idSub) : undefined))
  const idType = pickedType ?? suggested?.id_budget_type ?? null
  const idTag = pickedTag ?? data.tags[0].id_tag
  const value = Math.round(parseNumber(amount) * 100) / 100

  const create = () =>
    save(async () => {
      if (!savedPartial) {
        await createTransaction(
          supabase,
          {
            id_type: data.idType,
            id_category: idCategory,
            id_subcategory: idSub,
            id_budget_type: idType,
            ft_amount: value,
            dt_date: getTodayISOString(),
            ds_comments: null,
            id_family: idFamily,
            id_user_creator: idUser,
          },
          getCurrentMonthYear(),
          idTag,
          [idUser]
        )
        // Pase lo que pase después, no se apunta dos veces
        setSavedPartial(true)
      }
      const facts = await onSaved()
      if (!facts) setError('El gasto está guardado, pero no se ha podido comprobar. Pulsa otra vez.')
      else if (!facts.gasto) setError('El gasto está guardado, pero sin su tag. Puedes ponérsela en Analítica.')
    }, 'No se pudo guardar el gasto. Inténtalo de nuevo.')

  return (
    <>
      <label className="flex items-baseline justify-center gap-2 pb-5">
        <input
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(amountInput(event.target.value))}
          placeholder="0"
          aria-label="Importe en euros"
          className="w-40 bg-transparent text-right importe-grande text-5xl font-bold tabular-nums text-gray-900 placeholder:text-gray-300 focus:outline-none"
        />
        <span className="w-28 text-3xl font-semibold text-gray-400">€</span>
      </label>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Vertical">
        {data.categories
          .filter((item) => !idCategory || item.id_category === idCategory)
          .map((item) => (
            <Chip
              key={item.id_category}
              on={idCategory === item.id_category}
              onClick={() => {
                setIdCategory(idCategory ? null : item.id_category)
                setIdSub(null)
                setPickedType(null)
              }}
            >
              {verticalEmoji(item)} {item.ds_category}
              {idCategory ? ' ✕' : ''}
            </Chip>
          ))}
      </div>
      {idCategory && (
        <div className="mt-2 flex flex-wrap gap-2 border-l-2 border-[#90EBD6] pl-3" role="group" aria-label="Subvertical">
          {data.subs[idCategory].map((sub) => (
            <Chip
              key={sub.id_subcategory}
              on={idSub === sub.id_subcategory}
              onClick={() => {
                setIdSub(sub.id_subcategory)
                setPickedType(null)
              }}
            >
              {sub.ds_subcategory}
            </Chip>
          ))}
        </div>
      )}

      {idSub && (
        <dl className="mt-5 divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4">
          <Row label="Se descuenta de">
            <Select value={idType ?? ''} onChange={setPickedType} label="Partida" options={data.types.map((type) => [type.id_budget_type, type.ds_budget_type])} />
          </Row>
          <Row label="Tag">
            <Select value={idTag} onChange={setPickedTag} label="Tag" options={data.tags.map((tag) => [tag.id_tag, tag.ds_tag])} />
          </Row>
        </dl>
      )}
      <Footer label="Guardar gasto" onClick={create} disabled={value <= 0 || !idSub || !idType} busy={busy} error={error} onSkip={onSkip} />
    </>
  )
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex min-h-[48px] items-center justify-between gap-3">
    <dt className="shrink-0 text-sm text-gray-600">{label}</dt>
    <dd className="min-w-0">{children}</dd>
  </div>
)

function Select({ value, onChange, label, options }: { value: string; onChange: (value: string) => void; label: string; options: Array<[string, string]> }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="min-h-[44px] max-w-full rounded-lg border-0 bg-transparent py-0 text-right font-semibold text-gray-900 focus:ring-2 focus:ring-[#0d9488]">
      {!value && <option value="">Elige</option>}
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  )
}

/* ---------- 5. Analítica ---------- */

const VIEWS = ['Vertical', 'Partida', 'Tag'] as const

export function AnalyticsStep({ idFamily, idUser, onConfirm }: StepProps) {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Vertical')
  const { data, failed } = useLoad(async () => {
    const [idType, categories, types, tags] = await Promise.all([
      getTransactionTypeId(supabase, 'Expense'),
      getCategoriesByType(supabase, idFamily, 'Expense'),
      getBudgetTypes(supabase, idFamily),
      getTagsByFamily(supabase, idFamily),
    ])
    if (!idType) throw new Error('Sin tipo de gasto')
    // Por persona se suma su parte (ft_amount_user), nunca el total del gasto
    const { data: rows, error } = await supabase
      .from('gnp_fct_transactions')
      .select('id_category, id_budget_type, pml_rel_transaction_user!inner(ft_amount_user), pml_rel_transaction_tag(id_tag)')
      .eq('id_family', idFamily)
      .eq('id_type', idType)
      .eq('ds_month_declared', currentMonthKey())
      .eq('pml_rel_transaction_user.id_user', idUser)
    if (error) throw error
    const names = {
      Vertical: new Map(categories.map((item) => [item.id_category, `${verticalEmoji(item)} ${item.ds_category}`])),
      Partida: new Map(types.map((item) => [item.id_budget_type, item.ds_budget_type])),
      Tag: new Map(tags.map((item) => [item.id_tag, item.ds_tag])),
    }
    const totals = { Vertical: new Map<string, number>(), Partida: new Map<string, number>(), Tag: new Map<string, number>() }
    for (const row of rows || []) {
      const amount = row.pml_rel_transaction_user.reduce((sum, item) => sum + (item.ft_amount_user || 0), 0)
      const ids = { Vertical: row.id_category, Partida: row.id_budget_type, Tag: row.pml_rel_transaction_tag[0]?.id_tag }
      for (const key of VIEWS) {
        const name = names[key].get(ids[key] ?? '') ?? `Sin ${key.toLowerCase()}`
        totals[key].set(name, (totals[key].get(name) ?? 0) + amount)
      }
    }
    return totals
  })
  const bars = data ? Array.from(data[view].entries()).sort((a, b) => b[1] - a[1]).slice(0, 6) : []
  const max = Math.max(...bars.map(([, amount]) => amount), 1)

  return (
    <>
      <div className="grid grid-cols-3 rounded-2xl bg-gray-100 p-1" role="group" aria-label="Ver por">
        {VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={view === item}
            onClick={() => setView(item)}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${view === item ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'}`}
          >
            {item}
          </button>
        ))}
      </div>
      {!data ? (
        <Waiting failed={failed} />
      ) : bars.length === 0 ? (
        <p className="py-10 text-center text-gray-500">Aún no hay gastos este mes.</p>
      ) : (
        <>
          <p className="mb-3 mt-5 text-sm text-gray-500">Tus gastos de este mes</p>
          <ul className="space-y-4">
            {bars.map(([name, amount]) => (
              <li key={name}>
                <div className="flex justify-between gap-3">
                  <span className="truncate font-medium text-gray-900">{name}</span>
                  <span className="font-semibold tabular-nums text-gray-900">{formatMoney(amount, 2)}</span>
                </div>
                <div className="mt-1.5 h-3 rounded-full bg-gray-100">
                  <div className="h-3 rounded-full bg-[#0d9488] transition-all duration-500" style={{ width: `${Math.max((amount / max) * 100, 3)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <Footer label="Siguiente" onClick={onConfirm} />
    </>
  )
}
