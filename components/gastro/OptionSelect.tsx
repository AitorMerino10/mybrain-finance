'use client'

import { useState } from 'react'
import { addOption } from '@/lib/gastro/mutations'
import type { GastroConfig, GastroListKey, GastroOption } from '@/lib/gastro/types'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { Field, inputClass, softButton } from './ui'

const NEW = '__nueva__'

/** Crea una opción sin salir del formulario. */
export function NewOption({ list, options, config, onCreated, onCancel }: { list: GastroListKey; options: GastroOption[]; config: GastroConfig; onCreated: (name: string) => void; onCancel?: () => void }) {
  const section = useSectionRefresh()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create() {
    const clean = name.trim()
    if (!clean) return
    const existing = options.find((option) => option.list === list && option.name.toLowerCase() === clean.toLowerCase())
    if (existing) return onCreated(existing.name)
    setBusy(true)
    setError(null)
    try {
      await addOption(config, list, clean, options.filter((option) => option.list === list).length)
      await section.refresh()
      onCreated(clean)
      setName('')
    } catch {
      setError('No se ha podido crear. Prueba otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input
          autoFocus
          className={inputClass}
          value={name}
          maxLength={40}
          aria-label="Nombre de la opción nueva"
          placeholder="Nombre de la opción"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              void create()
            }
          }}
        />
        <button type="button" className={softButton} onClick={create} disabled={busy || !name.trim()}>
          Crear
        </button>
        {onCancel && (
          <button type="button" className={softButton} onClick={onCancel} disabled={busy}>
            Volver
          </button>
        )}
      </div>
      {error && <span role="alert" className="text-[14px] text-[#7A2412]">{error}</span>}
    </div>
  )
}

export function OptionSelect({
  label,
  list,
  options,
  config,
  value,
  onChange,
}: {
  label: string
  list: GastroListKey
  options: GastroOption[]
  config: GastroConfig
  value: string | null
  onChange: (value: string | null) => void
}) {
  const [creating, setCreating] = useState(false)
  const names = options.filter((option) => option.list === list).map((option) => option.name)
  // Una opción borrada de la lista sigue valiendo en las fichas que la tenían
  if (value && !names.includes(value)) names.push(value)

  if (creating) {
    return (
      <Field label={label}>
        <NewOption
          list={list}
          options={options}
          config={config}
          onCancel={() => setCreating(false)}
          onCreated={(name) => {
            onChange(name)
            setCreating(false)
          }}
        />
      </Field>
    )
  }
  return (
    <Field label={label}>
      <select className={inputClass} value={value ?? ''} onChange={(event) => (event.target.value === NEW ? setCreating(true) : onChange(event.target.value || null))}>
        <option value="">Sin elegir</option>
        {names.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        <option value={NEW}>+ Crear opción…</option>
      </select>
    </Field>
  )
}
