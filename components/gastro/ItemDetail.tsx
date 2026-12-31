'use client'

import { useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { averageRating, bottlesLeft, bottlesLeftOf, entryCost, euros, safeUrl, shortDate, spending } from '@/lib/gastro/calc'
import { KINDS, TRIED, WANT, statusLabel } from '@/lib/gastro/constants'
import { deleteItem, setItemStatus } from '@/lib/gastro/mutations'
import type { GastroEntry, GastroItem, GastroOption, GastroPhoto, GastroPurchase } from '@/lib/gastro/types'
import { DISPLAY, DeleteButton, ErrorText, Icon, Lightbox, Rating, Sheet, linkButton, primaryButton, softButton } from './ui'

export function ItemDetail({
  item,
  options,
  cellar,
  names,
  onClose,
  onEdit,
  onEntry,
  onOpenBottle,
  onPurchase,
}: {
  item: GastroItem
  options: GastroOption[]
  cellar: boolean
  names: Record<string, string>
  onClose: () => void
  onEdit: () => void
  onEntry: (entry: GastroEntry | null) => void
  onOpenBottle: () => void
  onPurchase: (purchase: GastroPurchase | null) => void
}) {
  const section = useSectionRefresh()
  const copy = KINDS[item.kind]
  const [zoom, setZoom] = useState<string | null>(null)
  const [statusError, setStatusError] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const spent = spending(item)
  const left = bottlesLeft(item)
  const url = safeUrl(item.url)
  const facts = [item.type, item.country, item.price != null ? euros(item.price) : null, ...item.tags].filter(Boolean)
  const statuses = Array.from(new Set([WANT, TRIED, ...options.filter((option) => option.list === 'status').map((option) => option.name), item.status]))
  const mapUrl =
    item.latitude != null || item.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([item.name, item.address ?? `${item.latitude},${item.longitude}`].join(', '))}${item.placeId ? `&query_place_id=${encodeURIComponent(item.placeId)}` : ''}`
      : null

  async function changeStatus(next: string) {
    setStatus(next)
    setStatusError(false)
    try {
      await setItemStatus(item.id, next)
      await section.refresh()
    } catch {
      setStatusError(true)
    } finally {
      setStatus(null)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={item.name}
      wide
      footer={
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {item.kind === 'wine' && cellar && left > 0 && (
            <button type="button" className={`${primaryButton} flex-1 sm:flex-none`} onClick={onOpenBottle}>
              Abrir botella
            </button>
          )}
          <button type="button" className={`${item.kind === 'wine' && cellar && left > 0 ? softButton + ' min-h-[48px]' : primaryButton} flex-1 sm:flex-none`} onClick={() => onEntry(null)}>
            {copy.addEntry}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-3">
          {facts.length > 0 && <p className="text-[16px] text-[#6E5D52]">{facts.join(' · ')}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <select
              aria-label="Estado"
              value={status ?? item.status}
              onChange={(event) => void changeStatus(event.target.value)}
              className="h-11 rounded-full border border-[#5C6630] bg-white px-4 text-[15px] font-semibold text-[#3E4520] outline-none focus:ring-2 focus:ring-[#5C6630]/30"
            >
              {statuses.map((name) => (
                <option key={name} value={name}>
                  {statusLabel(name)}
                </option>
              ))}
            </select>
            <button type="button" className={`${linkButton} px-1`} onClick={onEdit}>
              Editar ficha
            </button>
            {mapUrl && (
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={`${linkButton} gap-1.5 px-1`}>
                <Icon name="pin" className="h-4 w-4" />
                Mapa
              </a>
            )}
            {url && (
              <a href={url} target="_blank" rel="noopener noreferrer" className={`${linkButton} gap-1.5 px-1`}>
                <Icon name="external" className="h-4 w-4" />
                {item.kind === 'recipe' ? 'Ver vídeo o web' : 'Web'}
              </a>
            )}
          </div>
          {statusError && <ErrorText>No se ha podido cambiar el estado. Prueba otra vez.</ErrorText>}
          {item.address && <p className="text-[16px]">{item.address}</p>}
          {item.note && <p className="max-w-[65ch] whitespace-pre-wrap text-[16px] leading-relaxed">{item.note}</p>}
        </div>

        <PhotoStrip photos={item.photos} onZoom={setZoom} large />

        {item.kind === 'recipe' && (
          <div className="grid gap-7 md:grid-cols-[2fr_3fr] md:gap-10">
            <RecipeText title="Ingredientes" text={item.ingredients} onEdit={onEdit} />
            <RecipeText title="Paso a paso" text={item.steps} onEdit={onEdit} />
          </div>
        )}

        {item.kind === 'wine' && cellar && (
          <section className="flex flex-col gap-2 rounded-xl bg-[#F3EAD6] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[19px]" style={{ fontFamily: DISPLAY }}>
                {left === 0 ? 'No queda ninguna en casa' : left === 1 ? 'Queda 1 botella en casa' : `Quedan ${left} botellas en casa`}
              </h3>
              <button type="button" className={softButton} onClick={() => onPurchase(null)}>
                Añadir botellas
              </button>
            </div>
            {[...item.purchases].reverse().map((purchase) => (
              <button key={purchase.id} type="button" onClick={() => onPurchase(purchase)} className="flex min-h-[48px] items-center justify-between gap-3 border-t border-[#E1D4B8] py-1.5 text-left text-[15px]">
                <span>
                  {shortDate(purchase.date)}: {purchase.bottles === 1 ? '1 botella' : `${purchase.bottles} botellas`}
                  {purchase.price != null && ` a ${euros(purchase.price)}`}
                  <span className="block text-[14px] text-[#6E5D52]">
                    {`Quedan ${Math.max(0, bottlesLeftOf(item, purchase))}`}
                    {purchase.links.length > 0 && ` · con gasto en Finance`}
                  </span>
                </span>
                <Icon name="chevron" className="h-4 w-4 text-[#6E5D52]" />
              </button>
            ))}
          </section>
        )}

        <section className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="text-[21px]" style={{ fontFamily: DISPLAY }}>
              {item.entries.length === 0 ? 'Todavía sin probar' : copy.entries(item.entries.length)}
            </h3>
            <p className="flex items-center gap-3 text-[15px]">
              <Rating value={averageRating(item)} />
              {spent && (
                <span className="tabular-nums">
                  {euros(spent.total)}
                  {spent.count > 1 && ` en total, ${euros(spent.average)} de media`}
                </span>
              )}
            </p>
          </div>
          {item.entries.length === 0 && <p className="text-[15px] text-[#6E5D52]">Pulsa «{copy.addEntry}» para apuntar la primera vez.</p>}
          <ul className="flex flex-col divide-y divide-[#E5DAC5]">
            {item.entries.map((entry) => (
              <EntryRow key={entry.id} item={item} entry={entry} names={names} onOpen={() => onEntry(entry)} onZoom={setZoom} />
            ))}
          </ul>
        </section>

        <DeleteButton
          label="Borrar ficha"
          question="¿Borrar la ficha con todas sus entradas y fotos? Los gastos siguen en Finance."
          onConfirm={async () => {
            await deleteItem(item)
            await section.refresh()
            onClose()
          }}
        />
      </div>
      <Lightbox url={zoom} onClose={() => setZoom(null)} />
    </Sheet>
  )
}

function RecipeText({ title, text, onEdit }: { title: string; text: string | null; onEdit: () => void }) {
  return (
    <section>
      <h3 className="mb-2 text-[21px]" style={{ fontFamily: DISPLAY }}>
        {title}
      </h3>
      {text ? (
        <p className="whitespace-pre-wrap break-words text-[17px] leading-[1.7]">{text}</p>
      ) : (
        <button type="button" className={linkButton} onClick={onEdit}>
          Pegar el texto
        </button>
      )}
    </section>
  )
}

function PhotoStrip({ photos, onZoom, large = false }: { photos: GastroPhoto[]; onZoom: (url: string) => void; large?: boolean }) {
  const shown = photos.filter((photo): photo is GastroPhoto & { url: string } => Boolean(photo.url))
  if (shown.length === 0) return null
  return (
    <div className="flex gap-2.5 overflow-x-auto pb-1">
      {shown.map((photo) => (
        <button key={photo.id} type="button" onClick={() => onZoom(photo.url)} aria-label="Ver foto en grande" className="shrink-0 overflow-hidden rounded-lg bg-[#EFE5D0]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="Foto" loading="lazy" className={large ? 'h-52 w-auto max-w-[80vw] object-cover sm:h-60' : 'h-20 w-20 object-cover'} />
        </button>
      ))}
    </div>
  )
}

function EntryRow({ item, entry, names, onOpen, onZoom }: { item: GastroItem; entry: GastroEntry; names: Record<string, string>; onOpen: () => void; onZoom: (url: string) => void }) {
  const cost = entryCost(entry, item)
  const partial = entry.links.filter((link) => !link.isFull)
  const several = Object.keys(names).length > 1
  const approximate = cost != null && !entry.links.some((link) => link.isFull) && entry.cost != null
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[16px] font-semibold">
          {shortDate(entry.date)}
          {cost != null && (
            <span className="font-normal tabular-nums">
              {' · '}
              {euros(cost)}
              {approximate && ' aprox.'}
            </span>
          )}
          {entry.purchaseId && <span className="font-normal text-[#6E5D52]"> · de la bodega</span>}
        </p>
        <button type="button" className={`${linkButton} -my-2`} onClick={onOpen} aria-label={`Editar la entrada del ${shortDate(entry.date)}`}>
          Editar
        </button>
      </div>
      {entry.opinions.map((opinion) => (
        <div key={opinion.userId} className="text-[16px] leading-relaxed">
          <span className="mr-2 inline-flex items-center gap-2 align-baseline">
            {several && <span className="font-medium">{names[opinion.userId] ?? 'Otra persona'}</span>}
            <Rating value={opinion.rating} />
          </span>
          {opinion.comment && <span className="whitespace-pre-wrap">{opinion.comment}</span>}
        </div>
      ))}
      <PhotoStrip photos={entry.photos} onZoom={onZoom} />
      {entry.links.length > 0 && (
        <p className="flex items-start gap-1.5 text-[14px] text-[#6E5D52]">
          <Icon name="receipt" className="mt-0.5 h-4 w-4" />
          <span>
            {entry.links
              .filter((link) => link.isFull)
              .map((link) => `${link.expense.label}, ${euros(link.expense.amount)}`)
              .concat(partial.map((link) => `${link.expense.label}, ticket de ${euros(link.expense.amount)} que lleva más cosas`))
              .join(' · ')}
          </span>
        </p>
      )}
    </li>
  )
}
