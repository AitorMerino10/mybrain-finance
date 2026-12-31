'use client'

import { useRef, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { getTodayISOString } from '@/lib/date-utils'
import { bottlesLeftOf, parseNumber } from '@/lib/gastro/calc'
import { deletePurchase, savePurchase, syncLinks } from '@/lib/gastro/mutations'
import type { GastroItem, GastroPurchase } from '@/lib/gastro/types'
import { ExpensesField, toDrafts, type ExpenseDraft } from './ExpensesField'
import { DeleteButton, ErrorText, Field, Group, Sheet, inputClass, primaryButton } from './ui'

/** Botellas que entran en casa. */
export function PurchaseForm({ item, purchase, familyId, userId, onClose }: { item: GastroItem; purchase: GastroPurchase | null; familyId: string; userId: string; onClose: () => void }) {
  const section = useSectionRefresh()
  const [date, setDate] = useState(purchase?.date ?? getTodayISOString())
  const [bottles, setBottles] = useState(String(purchase?.bottles ?? 1))
  const [price, setPrice] = useState(String(purchase ? purchase.price ?? '' : item.price ?? '').replace('.', ','))
  const [links, setLinks] = useState<ExpenseDraft[]>(() => toDrafts(purchase?.links ?? []))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const savedId = useRef(purchase?.id ?? null)
  const opened = purchase ? purchase.bottles - bottlesLeftOf(item, purchase) : 0

  async function save() {
    const count = Number(bottles)
    if (!date) return setError('Elige la fecha.')
    if (!Number.isInteger(count) || count < 1 || count > 999) return setError('Pon cuántas botellas son.')
    if (count < opened) return setError(`De esta compra ya se ${opened === 1 ? 'ha abierto 1 botella' : `han abierto ${opened} botellas`}.`)
    if (price.trim() && parseNumber(price) == null) return setError('El precio no es un número.')
    setSaving(true)
    setError(null)
    try {
      savedId.current = await savePurchase(savedId.current, item.id, { date, bottles: count, price: parseNumber(price) })
      await syncLinks({ itemId: item.id, purchaseId: savedId.current }, links)
      await section.refresh()
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se ha podido guardar. Prueba otra vez.')
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Botellas de ${item.name}`}
      footer={
        <div className="flex flex-col gap-2">
          <ErrorText>{error}</ErrorText>
          <button type="button" className={`${primaryButton} w-full`} onClick={save} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 pt-1">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Botellas">
            <input className={inputClass} inputMode="numeric" value={bottles} onChange={(event) => setBottles(event.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Precio de cada una (€)">
            <input className={inputClass} inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="12,50" />
          </Field>
        </div>
        <Field label="Fecha de compra">
          <input type="date" className={inputClass} value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Group label="Gasto en Finance">
          <ExpensesField
            value={links}
            onChange={setLinks}
            date={date || getTodayISOString()}
            defaultFull={false}
            fullLabel="El importe entero es de estas botellas"
            suggestion={item.name}
            familyId={familyId}
            userId={userId}
          />
        </Group>
        {purchase && (
          <DeleteButton
            label="Borrar esta compra"
            question={opened ? '¿Borrarla? Las veces que se ha bebido se conservan, sin su coste.' : '¿Borrarla? Esas botellas dejan de contar como guardadas en casa.'}
            onConfirm={async () => {
              await deletePurchase(purchase.id)
              await section.refresh()
              onClose()
            }}
          />
        )}
      </div>
    </Sheet>
  )
}
