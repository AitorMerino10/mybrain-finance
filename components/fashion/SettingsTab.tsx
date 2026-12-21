'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DEFAULT_CATEGORIES, FASHION_COLORS, FASHION_COLOR_KEYS } from '@/lib/fashion/constants'
import { createCategories, deleteCategory, updateCategory } from '@/lib/fashion/mutations'
import type { FashionCategory, FashionColor, FashionData } from '@/lib/fashion/types'
import { DISPLAY, ErrorText, Pill, Sheet, cardClass, inputClass, primaryButton, softButton } from './ui'

function ColorPicker({ value, onChange }: { value: FashionColor; onChange: (c: FashionColor) => void }) {
  return (
    <div className="flex flex-wrap" role="group" aria-label="Color">
      {FASHION_COLOR_KEYS.map((key) => (
        <button key={key} type="button" onClick={() => onChange(key)} aria-pressed={value === key} aria-label={FASHION_COLORS[key].label} className="flex h-11 w-11 items-center justify-center">
          <span
            className="h-8 w-8 rounded-full"
            style={{ background: FASHION_COLORS[key].pin, boxShadow: value === key ? `0 0 0 2px #FFFDF8, 0 0 0 4px ${FASHION_COLORS[key].fg}` : undefined }}
          />
        </button>
      ))}
    </div>
  )
}

/** Pestaña Configuración: las categorías con las que cada persona ordena sus marcas. */
export function SettingsTab({ data, ownerName, onGoMine }: { data: FashionData; ownerName?: string; onGoMine: () => void }) {
  // null = cerrado; 'new' = categoría nueva
  const [editing, setEditing] = useState<FashionCategory | 'new' | null>(null)
  const close = useCallback(() => setEditing(null), [])
  const readOnly = ownerName !== undefined

  return (
    <section className="flex max-w-2xl flex-col gap-4">
      <div>
        <h2 className="text-[28px] font-medium leading-tight" style={{ fontFamily: DISPLAY }}>
          Categorías
        </h2>
        <p className="mt-1 text-[16px] text-[#5F5042]">
          {readOnly
            ? `Son las de ${ownerName} y solo se pueden cambiar desde su usuario. Tú tienes las tuyas.`
            : 'Son solo tuyas: cambia el nombre o el color, quita las que no uses o añade otras.'}
        </p>
      </div>
      <ul className={`${cardClass} divide-y divide-[#EDE3D1] overflow-hidden`}>
        {data.categories.map((c) => {
          const count = data.brands.filter((b) => b.categoryIds.includes(c.id)).length
          const row = (
            <>
              <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: FASHION_COLORS[c.color].pin }} aria-hidden />
              <span className="min-w-0 flex-1 break-words text-[17px]">{c.name}</span>
              <span className="shrink-0 text-[14px] text-[#6F5F50]">
                {count} {count === 1 ? 'marca' : 'marcas'}
              </span>
            </>
          )
          return (
            <li key={c.id}>
              {readOnly ? (
                <div className="flex min-h-[56px] items-center gap-3 px-4 py-3">{row}</div>
              ) : (
                <button type="button" onClick={() => setEditing(c)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#FDF5E3]">
                  {row}
                  <span className="shrink-0 text-[15px] text-[#A9470F] underline underline-offset-4">Editar</span>
                </button>
              )}
            </li>
          )
        })}
        {data.categories.length === 0 && <li className="px-4 py-4 text-[16px] text-[#6F5F50]">Todavía no hay categorías.</li>}
      </ul>
      <button type="button" className={`${readOnly ? softButton : primaryButton} self-start`} onClick={() => (readOnly ? onGoMine() : setEditing('new'))}>
        {readOnly ? 'Ir a mis categorías' : 'Añadir categoría'}
      </button>
      <Sheet open={editing !== null} onClose={close} title={editing === 'new' ? 'Nueva categoría' : 'Editar categoría'}>
        {editing && <CategoryForm category={editing === 'new' ? null : editing} data={data} onDone={close} />}
      </Sheet>
    </section>
  )
}

function CategoryForm({ category, data, onDone }: { category: FashionCategory | null; data: FashionData; onDone: () => void }) {
  const router = useRouter()
  const unused = FASHION_COLOR_KEYS.find((k) => !data.categories.some((c) => c.color === k)) ?? 'rosa'
  const [name, setName] = useState(category?.name ?? '')
  const [color, setColor] = useState<FashionColor>(category?.color ?? unused)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      router.refresh()
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar')
      setBusy(false)
    }
  }

  function save() {
    if (!name.trim()) return setError('Falta el nombre')
    const order = Math.max(-1, ...data.categories.map((c) => c.order)) + 1
    run(() => (category ? updateCategory(category.id, name, color) : createCategories([{ name, color, order }])))
  }

  function remove() {
    if (!category) return
    if (window.confirm(`¿Quitar la categoría ${category.name}? Las marcas que la tienen no se borran.`)) run(() => deleteCategory(category.id))
  }

  return (
    <div className="flex flex-col gap-5 pb-2 pt-1">
      <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Ej. Trajes" aria-label="Nombre de la categoría" />
      <ColorPicker value={color} onChange={setColor} />
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className={softButton} onClick={onDone} disabled={busy}>
          Cancelar
        </button>
        <div className="flex items-center gap-2">
          {category && (
            <button type="button" className="h-11 px-2 text-[15px] text-[#8A2F1C] underline underline-offset-4" onClick={remove} disabled={busy}>
              Quitar
            </button>
          )}
          <button type="button" className={primaryButton} onClick={save} disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Primera vez: cada persona elige con qué categorías empieza. */
export function Welcome() {
  const router = useRouter()
  const [chosen, setChosen] = useState<string[]>(DEFAULT_CATEGORIES.map((c) => c.name))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start() {
    setBusy(true)
    setError(null)
    try {
      await createCategories(DEFAULT_CATEGORIES.filter((c) => chosen.includes(c.name)).map((c, order) => ({ name: c.name, color: c.color, order })))
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar')
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-5 py-6">
      <h2 className="text-[28px] font-medium leading-tight" style={{ fontFamily: DISPLAY }}>
        ¿Qué te gusta apuntar?
      </h2>
      <p className="text-[17px] text-[#5F5042]">Deja marcadas las categorías que vayas a usar. Luego puedes añadir otras o cambiarles el nombre.</p>
      <ul className="flex flex-col gap-3">
        {DEFAULT_CATEGORIES.map((c) => (
          <li key={c.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Pill color={c.color} active={chosen.includes(c.name)} onClick={() => setChosen(chosen.includes(c.name) ? chosen.filter((x) => x !== c.name) : [...chosen, c.name])}>
              {c.name}
            </Pill>
            <span className="text-[14px] text-[#6F5F50]">{c.hint}</span>
          </li>
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
      <button type="button" className={`${primaryButton} self-start`} onClick={start} disabled={busy || chosen.length === 0}>
        {busy ? 'Preparando…' : 'Empezar'}
      </button>
    </section>
  )
}
