'use client'

import { useRef, useState } from 'react'
import PlacePicker from '@/components/PlacePicker'
import { useUsualPlaces } from '@/components/useUsualPlaces'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { KINDS, TRIED, WANT, statusLabel } from '@/lib/gastro/constants'
import { parseNumber } from '@/lib/gastro/calc'
import { countryOfAddress } from '@/lib/gastro/map'
import { addPhoto, createItem, deleteItem, deletePhoto, updateItem } from '@/lib/gastro/mutations'
import type { GastroConfig, GastroItem, GastroKind, GastroOption } from '@/lib/gastro/types'
import type { PlaceValue } from '@/lib/places'
import { NewOption, OptionSelect } from './OptionSelect'
import { PhotoField } from './PhotoField'
import { DeleteButton, ErrorText, Field, Group, Pill, Sheet, areaClass, inputClass, linkButton, primaryButton } from './ui'

/** Alta y edición de una ficha. */
export function ItemForm({
  kind,
  item,
  options,
  config,
  familyId,
  onClose,
  onSaved,
  onDeleted,
}: {
  kind: GastroKind
  item: GastroItem | null
  options: GastroOption[]
  config: GastroConfig
  familyId: string
  onClose: () => void
  onSaved: (id: string) => void
  onDeleted: () => void
}) {
  const section = useSectionRefresh()
  const copy = KINDS[kind]
  const [form, setForm] = useState({
    name: item?.name ?? '',
    status: item?.status ?? WANT,
    type: item?.type ?? null,
    country: item?.country ?? null,
    tags: item?.tags ?? [],
    note: item?.note ?? '',
    url: item?.url ?? '',
    ingredients: item?.ingredients ?? '',
    steps: item?.steps ?? '',
    address: item?.address ?? '',
    price: item?.price != null ? String(item.price).replace('.', ',') : '',
  })
  const [place, setPlace] = useState<PlaceValue | null>(
    item?.latitude != null && item.longitude != null
      ? { latitude: item.latitude, longitude: item.longitude, name: item.name, address: item.address, placeId: item.placeId }
      : null,
  )
  const [files, setFiles] = useState<File[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [newTag, setNewTag] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Si falla algo a medias (una foto), al reintentar no se crea otra ficha
  const savedId = useRef(item?.id ?? null)

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((previous) => ({ ...previous, [key]: value }))
  const names = (list: GastroOption['list'], current: string[]) =>
    Array.from(new Set([...options.filter((option) => option.list === list).map((option) => option.name), ...current]))
  const statuses = [WANT, TRIED, ...names('status', [form.status]).filter((name) => name !== WANT && name !== TRIED)]

  async function save() {
    if (!form.name.trim()) return setError('Ponle un nombre.')
    if (form.price.trim() && parseNumber(form.price) == null) return setError('El precio no es un número.')
    setSaving(true)
    setError(null)
    // Si se ha cambiado la dirección a mano, el punto que se buscó para la anterior ya no vale: el mapa busca otro
    const moved = form.address.trim() !== (item?.address ?? '')
    const point = place && !place.placeId && place.address && moved && place.address !== form.address.trim() ? null : place
    const input = {
      ...form,
      kind,
      country: kind === 'restaurant' ? countryOfAddress(form.address) ?? (moved ? null : form.country) : form.country,
      price: parseNumber(form.price),
      latitude: point?.latitude ?? null,
      longitude: point?.longitude ?? null,
      placeId: point?.placeId ?? null,
    }
    try {
      if (savedId.current) await updateItem(savedId.current, input)
      else savedId.current = await createItem(config, input)
      for (const photo of item?.photos.filter((candidate) => removed.includes(candidate.id)) ?? []) {
        await deletePhoto(photo)
        setRemoved((previous) => previous.filter((id) => id !== photo.id))
      }
      for (const file of files) {
        await addPhoto(savedId.current, null, file)
        setFiles((previous) => previous.filter((candidate) => candidate !== file))
      }
      await section.refresh()
      onSaved(savedId.current)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se ha podido guardar. Prueba otra vez.')
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? `Editar ${item.name}` : copy.add}
      wide={kind === 'recipe'}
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
        <Field label="Nombre">
          <input
            className={inputClass}
            value={form.name}
            maxLength={120}
            onChange={(event) => set('name', event.target.value)}
            placeholder={kind === 'recipe' ? 'Risotto de setas' : kind === 'wine' ? 'Viña Tondonia Reserva 2012' : 'Nombre del restaurante'}
          />
        </Field>

        <Group label="Estado">
          <div className="flex flex-wrap gap-2">
            {statuses.map((status) => (
              <Pill key={status} active={form.status === status} onClick={() => set('status', status)}>
                {statusLabel(status)}
              </Pill>
            ))}
          </div>
        </Group>

        {kind === 'restaurant' && <RestaurantPlace familyId={familyId} place={place} onPlace={(next) => {
          setPlace(next)
          if (next) setForm((previous) => ({ ...previous, name: previous.name.trim() ? previous.name : next.name ?? '', address: next.address ?? previous.address }))
        }} />}
        {kind === 'restaurant' && (
          <Field label="Dirección">
            <input className={inputClass} value={form.address} onChange={(event) => set('address', event.target.value)} placeholder="Calle, número y ciudad" />
          </Field>
        )}

        <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
          <OptionSelect label={copy.typeLabel} list={copy.typeList} options={options} config={config} value={form.type} onChange={(value) => set('type', value)} />
          {kind === 'wine' && <OptionSelect label="País" list="country" options={options} config={config} value={form.country} onChange={(value) => set('country', value)} />}
          {kind === 'wine' && (
            <Field label="Precio (€)">
              <input className={inputClass} inputMode="decimal" value={form.price} onChange={(event) => set('price', event.target.value)} placeholder="12,50" />
            </Field>
          )}
        </div>

        {kind === 'recipe' && (
          <>
            <Field label="Explicación">
              <textarea className={areaClass} rows={2} value={form.note} onChange={(event) => set('note', event.target.value)} placeholder="Qué es y por qué queréis hacerla" />
            </Field>
            <Field label="Enlace al vídeo o la web">
              <input className={inputClass} inputMode="url" value={form.url} onChange={(event) => set('url', event.target.value)} placeholder="https://" />
            </Field>
            <div className="grid gap-6 md:grid-cols-[2fr_3fr] md:gap-4">
              <Field label="Ingredientes">
                <textarea className={areaClass} rows={10} value={form.ingredients} onChange={(event) => set('ingredients', event.target.value)} placeholder="Pega aquí la lista" />
              </Field>
              <Field label="Paso a paso">
                <textarea className={areaClass} rows={10} value={form.steps} onChange={(event) => set('steps', event.target.value)} placeholder="Pega aquí los pasos" />
              </Field>
            </div>
          </>
        )}

        <Group label="Fotos">
          <PhotoField saved={item?.photos ?? []} removed={removed} files={files} onRemoved={setRemoved} onFiles={setFiles} />
        </Group>

        {kind !== 'recipe' && (
          <>
            <Field label="Comentario">
              <textarea className={areaClass} rows={3} value={form.note} onChange={(event) => set('note', event.target.value)} placeholder={kind === 'wine' ? 'Bodega, uva, quién lo recomendó…' : 'Quién lo recomendó, qué pedir…'} />
            </Field>
            <Field label="Web (opcional)">
              <input className={inputClass} inputMode="url" value={form.url} onChange={(event) => set('url', event.target.value)} placeholder="https://" />
            </Field>
          </>
        )}

        <Group label="Etiquetas">
          <div className="flex flex-wrap gap-2">
            {names('tag', form.tags).map((tag) => (
              <Pill
                key={tag}
                active={form.tags.includes(tag)}
                onClick={() => set('tags', form.tags.includes(tag) ? form.tags.filter((other) => other !== tag) : [...form.tags, tag])}
              >
                {tag}
              </Pill>
            ))}
            {!newTag && (
              <button type="button" className={`${linkButton} px-2`} onClick={() => setNewTag(true)}>
                Crear etiqueta
              </button>
            )}
          </div>
          {newTag && (
            <NewOption
              list="tag"
              options={options}
              config={config}
              onCancel={() => setNewTag(false)}
              onCreated={(tag) => {
                set('tags', form.tags.includes(tag) ? form.tags : [...form.tags, tag])
                setNewTag(false)
              }}
            />
          )}
        </Group>
        {item && (
          <DeleteButton
            label="Borrar ficha"
            question="¿Borrar la ficha con todas sus entradas y fotos? Los gastos siguen en Finance."
            onConfirm={async () => {
              await deleteItem(item)
              await section.refresh()
              onDeleted()
            }}
          />
        )}
      </div>
    </Sheet>
  )
}

/** Buscador de sitios de Finance: Google Maps y los sitios de los gastos. */
function RestaurantPlace({ familyId, place, onPlace }: { familyId: string; place: PlaceValue | null; onPlace: (place: PlaceValue | null) => void }) {
  const { knownPlaces } = useUsualPlaces(familyId, null, null)
  // El buscador es el de Finance: aquí, con los colores de Gastro
  return (
    <div className="[&_input]:!rounded-lg [&_input]:!border-[#DDD0B8] [&_input]:!text-[16px] [&_input]:!shadow-none [&_label]:!text-[15px] [&_label]:!font-semibold [&_label]:!text-[#2B1B17]">
      <PlacePicker value={place} onChange={onPlace} knownPlaces={knownPlaces} />
    </div>
  )
}
