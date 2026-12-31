'use client'

import { useRef, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { getTodayISOString } from '@/lib/date-utils'
import { nextPurchase, parseNumber } from '@/lib/gastro/calc'
import { KINDS } from '@/lib/gastro/constants'
import { addPhoto, createEntry, deleteEntry, deletePhoto, saveOpinion, syncLinks, updateEntry } from '@/lib/gastro/mutations'
import type { GastroEntry, GastroItem } from '@/lib/gastro/types'
import { ExpensesField, toDrafts, type ExpenseDraft } from './ExpensesField'
import { PhotoField } from './PhotoField'
import { DeleteButton, ErrorText, Field, Group, Rating, Sheet, Stars, areaClass, inputClass, primaryButton } from './ui'

const FULL_LABEL = {
  recipe: 'El importe entero es de este plato',
  wine: 'El importe entero es de este vino',
  restaurant: 'El importe entero es de esta visita',
}

/** Una vez que se cocina, se va o se bebe. `fromCellar`: la botella sale de la bodega. */
export function EntryForm({
  item,
  entry,
  fromCellar = false,
  familyId,
  userId,
  names,
  onClose,
}: {
  item: GastroItem
  entry: GastroEntry | null
  fromCellar?: boolean
  familyId: string
  userId: string
  names: Record<string, string>
  onClose: () => void
}) {
  const section = useSectionRefresh()
  const mine = entry?.opinions.find((opinion) => opinion.userId === userId)
  const others = entry?.opinions.filter((opinion) => opinion.userId !== userId) ?? []
  const [date, setDate] = useState(entry?.date ?? getTodayISOString())
  const [rating, setRating] = useState<number | null>(mine?.rating ?? null)
  const [comment, setComment] = useState(mine?.comment ?? '')
  const [cost, setCost] = useState(entry?.cost != null ? String(entry.cost).replace('.', ',') : '')
  const [links, setLinks] = useState<ExpenseDraft[]>(() => toDrafts(entry?.links ?? []))
  const [files, setFiles] = useState<File[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const savedId = useRef(entry?.id ?? null)
  const purchase = useRef(fromCellar ? nextPurchase(item) : null).current
  const cellarBottle = Boolean(purchase || entry?.purchaseId)
  const hasFull = links.some((link) => link.isFull)

  async function save() {
    if (!date) return setError('Elige la fecha.')
    if (cost.trim() && parseNumber(cost) == null) return setError('El coste no es un número.')
    setSaving(true)
    setError(null)
    try {
      if (savedId.current) await updateEntry(savedId.current, { date, cost: parseNumber(cost) })
      else savedId.current = await createEntry(item.id, { date, cost: parseNumber(cost), purchaseId: purchase?.id })
      const id = savedId.current
      await saveOpinion(userId, item.id, id, rating, comment)
      await syncLinks({ itemId: item.id, entryId: id }, links)
      for (const photo of entry?.photos.filter((candidate) => removed.includes(candidate.id)) ?? []) {
        await deletePhoto(photo)
        setRemoved((previous) => previous.filter((other) => other !== photo.id))
      }
      for (const file of files) {
        await addPhoto(item.id, id, file)
        setFiles((previous) => previous.filter((candidate) => candidate !== file))
      }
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
      title={cellarBottle && !entry ? `Abrir una botella de ${item.name}` : `${item.name}: ${KINDS[item.kind].entryTitle.toLowerCase()}`}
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
        <Field label="Fecha">
          <input type="date" className={inputClass} value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Group label="Mi nota">
          <Stars value={rating} onChange={setRating} label="Mi nota" />
        </Group>
        <Field label="Mi comentario">
          <textarea
            className={areaClass}
            rows={3}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={item.kind === 'recipe' ? 'Qué cambiaría la próxima vez' : item.kind === 'wine' ? 'Con qué lo tomamos, qué tal' : 'Qué pedimos, qué repetiría'}
          />
        </Field>
        {others.map((opinion) => (
          <div key={opinion.userId} className="rounded-lg bg-[#F3EAD6] px-4 py-3 text-[15px]">
            <p className="flex items-center gap-2 font-semibold">
              {names[opinion.userId] ?? 'Otra persona'} <Rating value={opinion.rating} />
            </p>
            {opinion.comment && <p className="mt-1 whitespace-pre-wrap">{opinion.comment}</p>}
          </div>
        ))}
        <Group label="Fotos">
          <PhotoField saved={entry?.photos ?? []} removed={removed} files={files} onRemoved={setRemoved} onFiles={setFiles} />
        </Group>
        {!cellarBottle && (
          <Group
            label="Gasto en Finance"
            hint={item.kind === 'recipe' ? 'Un ticket del súper lleva más cosas: se guarda la relación, pero no cuenta entero como coste del plato.' : undefined}
          >
            <ExpensesField
              value={links}
              onChange={setLinks}
              date={date || getTodayISOString()}
              defaultFull={item.kind === 'restaurant'}
              fullLabel={FULL_LABEL[item.kind]}
              suggestion={item.name}
              place={
                item.kind === 'restaurant' && item.latitude != null && item.longitude != null
                  ? { latitude: item.latitude, longitude: item.longitude, name: item.name, address: item.address, placeId: item.placeId }
                  : null
              }
              familyId={familyId}
              userId={userId}
            />
          </Group>
        )}
        {!cellarBottle && !hasFull && (
          <Field label="Coste aproximado en € (opcional)">
            <input className={inputClass} inputMode="decimal" value={cost} onChange={(event) => setCost(event.target.value)} placeholder="8" />
          </Field>
        )}
        {entry && (
          <DeleteButton
            label="Borrar esta entrada"
            question={`¿Borrarla con sus fotos y comentarios?${entry.links.length ? ' El gasto sigue en Finance.' : ''}`}
            onConfirm={async () => {
              await deleteEntry(entry)
              await section.refresh()
              onClose()
            }}
          />
        )}
      </div>
    </Sheet>
  )
}
