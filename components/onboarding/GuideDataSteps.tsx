'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getCategoriesByType, getSubcategoriesByCategories, getTransactionTypeId, type Category, type Subcategory } from '@/lib/categories'
import { budgetTypeAppliesTo, getBudgetTypes, getSubcategoryBudgetDefaults, type BudgetType } from '@/lib/budgets'
import { parseNumber } from '@/lib/budget-calculator'
import { getCurrentMonthYear, getTodayISOString } from '@/lib/date-utils'
import { createTag, getTagsByFamily } from '@/lib/tags'
import { createTransaction } from '@/lib/transactions'
import { verticalEmoji } from '@/lib/starter-templates'
import { amountInput, Chip, Footer, useLoad, useSaving, Waiting, type StepProps } from './guide-ui'

/* ---------- Tag ---------- */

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

/* ---------- Gasto ---------- */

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
  const [pickedTag, setPickedTag] = useState('')
  const [month, setMonth] = useState(getCurrentMonthYear)
  const [savedPartial, setSavedPartial] = useState(false)
  const { busy, error, setError, save } = useSaving()
  if (!data) return <Waiting failed={failed} />

  if (data.categories.length === 0) {
    return (
      <>
        <p className="rounded-2xl bg-amber-50 p-4 text-amber-900">Antes necesitas una vertical con subverticales. Vuelve atrás con la flecha.</p>
        <Footer label="Omitir este paso" onClick={onSkip} />
      </>
    )
  }

  const suggested = data.types.find((type) => type.id_budget_type === (idSub ? data.defaults.get(idSub) : undefined))
  const idType = pickedType ?? suggested?.id_budget_type ?? null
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
          month,
          pickedTag || null,
          [idUser]
        )
        // Pase lo que pase después, no se apunta dos veces
        setSavedPartial(true)
      }
      const facts = await onSaved()
      if (!facts) setError('El gasto está guardado, pero no se ha podido comprobar. Pulsa otra vez.')
      else if (!facts.gasto) setError('El gasto está guardado, pero falta algún dato. Puedes completarlo en Analítica › Detalle.')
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
          {data.types.length > 0 && <Row label="Se descuenta de">
            <Select value={idType ?? ''} onChange={setPickedType} label="Partida" options={data.types.map((type) => [type.id_budget_type, type.ds_budget_type])} />
          </Row>}
          {data.tags.length > 0 && (
            <Row label="Tag (opcional)">
              <Select value={pickedTag} onChange={setPickedTag} label="Tag" options={[['', 'Sin tag'], ...data.tags.map((tag): [string, string] => [tag.id_tag, tag.ds_tag])]} />
            </Row>
          )}
          <Row label="Mes declarado">
            <Select value={month} onChange={setMonth} label="Mes declarado" options={monthOptions()} />
          </Row>
        </dl>
      )}
      {idSub && (
        <p className="mt-3 text-sm leading-relaxed text-gray-600">
          El <strong>mes declarado</strong> es el mes en el que cuenta, aunque pagues otro día. Casi siempre es el actual, pero si cobras la nómina el 30 de enero para vivir en febrero, pon febrero.
        </p>
      )}
      <Footer label="Guardar gasto" onClick={create} disabled={value <= 0 || !idSub || (data.types.length > 0 && !idType)} busy={busy} error={error} onSkip={onSkip} />
    </>
  )
}

/** El mes pasado, este y el que viene, en el formato MM-AAAA que espera createTransaction */
function monthOptions(): Array<[string, string]> {
  const now = new Date()
  return [-1, 0, 1].map((offset) => {
    const date = new Date(now.getFullYear(), now.getMonth() + offset, 1)
    return [`${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`, date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })]
  })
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
      {!value && !options.some(([id]) => id === '') && <option value="">Elige</option>}
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  )
}
