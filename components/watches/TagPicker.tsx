'use client'

import { useState } from 'react'
import { ToggleChip, inputClass } from './ui'

export function TagPicker({
  options,
  selected,
  onChange,
}: {
  options: string[]
  selected: string[]
  onChange: (names: string[]) => void
}) {
  const [adding, setAdding] = useState('')
  const all = Array.from(new Set([...options, ...selected]))
  const has = (n: string) => selected.some((s) => s.toLowerCase() === n.toLowerCase())
  const toggle = (n: string) =>
    onChange(has(n) ? selected.filter((s) => s.toLowerCase() !== n.toLowerCase()) : [...selected, n])

  return (
    <div className="flex flex-wrap gap-2">
      {all.map((n) => (
        <ToggleChip key={n} active={has(n)} onClick={() => toggle(n)}>
          {n}
        </ToggleChip>
      ))}
      <div className="flex">
        <input
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            const v = adding.trim()
            if (v && !has(v)) onChange([...selected, v])
            setAdding('')
          }}
          placeholder="+ Otro"
          aria-label="Añadir otro"
          className={`${inputClass} !h-9 !w-28 !text-[13px]`}
        />
      </div>
    </div>
  )
}
