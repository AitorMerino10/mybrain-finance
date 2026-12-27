'use client'

import { useEffect, useState } from 'react'

const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const YEARS_AROUND = 10

/**
 * El selector de mes del navegador solo se usa en móvil y tablet. En ordenador, Safari y Firefox lo muestran como
 * un campo de texto libre, y a medio escribir ("2026") deja un mes inválido que rompe los cálculos de fechas.
 */
function canUseNativePicker(): boolean {
  const input = document.createElement('input')
  input.setAttribute('type', 'month')
  return input.type === 'month' && window.matchMedia('(pointer: coarse)').matches
}

/** Selector de mes. `value` y lo que recibe `onChange` son siempre YYYY-MM, o '' si es `optional` y está vacío. */
export default function MonthInput({
  value,
  onChange,
  min,
  max,
  optional = false,
  className = '',
}: {
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  optional?: boolean
  className?: string
}) {
  const [native, setNative] = useState(false)
  useEffect(() => setNative(canUseNativePicker()), [])

  if (native) {
    return (
      <input
        type="month"
        value={value}
        min={min}
        max={max}
        onChange={(event) => (event.target.value || optional) && onChange(event.target.value)}
        className={className}
      />
    )
  }

  const [year, month] = value.split('-')
  const currentYear = new Date().getFullYear()
  const defaultYear = (min || '').slice(0, 4) || String(currentYear)
  const selectedYear = Number(year || defaultYear)
  const firstYear = min ? Math.min(Number(min.slice(0, 4)), selectedYear) : Math.min(currentYear - YEARS_AROUND, selectedYear)
  const lastYear = max ? Math.max(Number(max.slice(0, 4)), selectedYear) : Math.max(currentYear + YEARS_AROUND, selectedYear)
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => String(firstYear + index))

  const change = (nextYear: string, nextMonth: string) => {
    if (!nextMonth) return onChange('')
    const next = `${nextYear}-${nextMonth}`
    if (min && next < min) return onChange(min)
    if (max && next > max) return onChange(max)
    onChange(next)
  }

  const selectClass = `${className} !w-auto min-w-0 flex-auto`

  return (
    <span className="flex gap-2">
      <select aria-label="Mes" className={selectClass} value={month || ''} onChange={(event) => change(year || defaultYear, event.target.value)}>
        {optional && <option value="">Sin mes</option>}
        {MONTH_NAMES.map((name, index) => (
          <option key={name} value={String(index + 1).padStart(2, '0')}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label="Año"
        className={selectClass}
        value={String(selectedYear)}
        disabled={!month}
        onChange={(event) => change(event.target.value, month)}
      >
        {years.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </span>
  )
}
