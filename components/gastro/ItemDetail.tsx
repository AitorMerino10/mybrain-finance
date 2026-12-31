'use client'

import { useState, type ReactNode } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { averageRating, bottlesLeft, bottlesLeftOf, entryCost, euros, safeUrl, shortDate, spending } from '@/lib/gastro/calc'
import { KINDS, TRIED, WANT, statusLabel } from '@/lib/gastro/constants'
import { setItemStatus } from '@/lib/gastro/mutations'
import type { GastroEntry, GastroItem, GastroOption, GastroPhoto, GastroPurchase } from '@/lib/gastro/types'
import { DISPLAY, ErrorText, Icon, Lightbox, Rating, Sheet, linkButton, primaryButton, softButton } from './ui'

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
  const rating = averageRating(item)
  const facts: [string, ReactNode][] = []
  if (item.type) facts.push([copy.typeLabel, item.type])
  if (item.country) facts.push(['País', item.country])
  if (item.price != null) facts.push(['Precio', euros(item.price)])
  if (item.kind === 'restaurant' && spent) facts.push(['Gasto medio', euros(spent.average)])
  if (rating != null) facts.push(['Nota media', <Rating key="nota" value={rating} />])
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
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Estado"
            value={status ?? item.status}
            onChange={(event) => void changeStatus(event.target.value)}
            className="h-11 max-w-full rounded-lg border border-[#5C6630] bg-[#EEF0DC] px-3 text-[16px] font-semibold text-[#3E4520] outline-none focus:ring-2 focus:ring-[#5C6630]/30"
          >
            {statuses.map((name) => (
              <option key={name} value={name}>
                {statusLabel(name)}
              </option>
            ))}
          </select>
          <button type="button" className={softButton} onClick={onEdit}>
            Editar
          </button>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className={softButton}>
              <Icon name="external" className="h-4 w-4" />
              {item.kind === 'recipe' ? 'Vídeo o web' : 'Web'}
            </a>
          )}
        </div>
        {statusError && <ErrorText>No se ha podido cambiar el estado. Prueba otra vez.</ErrorText>}

        <PhotoStrip photos={item.photos} onZoom={setZoom} large />

        {(facts.length > 0 || item.address || item.note || item.tags.length > 0) && (
          <div className="divide-y divide-[#E5DAC5] rounded-xl bg-white px-4 ring-1 ring-[#E5DAC5] sm:px-6">
            {facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 py-4 sm:grid-cols-4">
                {facts.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[14px] text-[#6E5D52]">{label}</dt>
                    <dd className="mt-0.5 break-words text-[18px] font-semibold leading-snug">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {item.address && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <p className="min-w-0 text-[16px] leading-snug">{item.address}</p>
                <a href={mapUrl!} target="_blank" rel="noopener noreferrer" className={`${linkButton} shrink-0 gap-1.5`}>
                  <Icon name="pin" className="h-4 w-4" />
                  Mapa
                </a>
              </div>
            )}
            {item.note && <p className="max-w-[65ch] whitespace-pre-wrap py-3.5 text-[16px] leading-relaxed">{item.note}</p>}
            {item.tags.length > 0 && (
              <ul aria-label="Etiquetas" className="flex flex-wrap gap-2 py-3.5">
                {item.tags.map((tag) => (
                  <li key={tag} className="rounded-full bg-[#F3EAD6] px-3 py-1.5 text-[15px] leading-none">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {item.kind === 'recipe' && (
          <div className="grid overflow-hidden rounded-xl bg-white ring-1 ring-[#E5DAC5] md:grid-cols-[2fr_3fr]">
            <div className="border-b border-[#E5DAC5] p-4 sm:p-6 md:border-b-0 md:border-r">
              <RecipeText title="Ingredientes" text={item.ingredients} onEdit={onEdit} />
            </div>
            <div className="p-4 sm:p-6">
              <RecipeText title="Paso a paso" text={item.steps} onEdit={onEdit} steps />
            </div>
          </div>
        )}

        {item.kind === 'wine' && cellar && (
          <section className="divide-y divide-[#E5DAC5] rounded-xl bg-white px-4 ring-1 ring-[#E5DAC5] sm:px-6">
            <div className="flex items-center justify-between gap-3 py-3">
              <h3>
                <span className="block text-[14px] text-[#6E5D52]">En casa</span>
                <span className="block text-[18px] font-semibold">{left === 0 ? 'Ninguna botella' : left === 1 ? '1 botella' : `${left} botellas`}</span>
              </h3>
              <button type="button" className={softButton} onClick={() => onPurchase(null)} aria-label="Añadir botellas">
                Añadir
              </button>
            </div>
            {[...item.purchases].reverse().map((purchase) => (
              <button key={purchase.id} type="button" onClick={() => onPurchase(purchase)} className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2 text-left text-[15px]">
                <span>
                  {purchase.bottles === 1 ? 'Comprada 1' : `Compradas ${purchase.bottles}`} el {shortDate(purchase.date)}
                  <span className="block text-[14px] text-[#6E5D52]">
                    {[purchase.price != null && `${euros(purchase.price)} cada una`, purchase.links.length > 0 && 'con gasto en Finance'].filter(Boolean).join(', ')}
                  </span>
                </span>
                <Icon name="chevron" className="h-4 w-4 text-[#6E5D52]" />
              </button>
            ))}
          </section>
        )}

        {/* Las veces: sobre otro fondo, para no confundirlas con los datos de la ficha. Sin ninguna, no se enseña nada. */}
        {item.entries.length > 0 && (
          <section className="-mx-5 -mb-6 flex flex-col gap-4 border-t border-[#E1D4B8] bg-[#F1E7D1] px-5 pb-6 pt-5 sm:-mx-7 sm:px-7">
            <div>
              <h3 className="text-[21px] leading-tight text-[#5A1620]" style={DISPLAY}>
                {copy.entries(item.entries.length)}
              </h3>
              {spent && spent.count > 1 && (
                <p className="mt-1 text-[15px] tabular-nums text-[#6E5D52]">
                  {euros(spent.total)} en total, {euros(spent.average)} de media
                </p>
              )}
            </div>
            <ul className="flex flex-col gap-3">
              {item.entries.map((entry) => (
                <EntryRow key={entry.id} item={item} entry={entry} names={names} onOpen={() => onEntry(entry)} onZoom={setZoom} />
              ))}
            </ul>
          </section>
        )}
      </div>
      <Lightbox url={zoom} onClose={() => setZoom(null)} />
    </Sheet>
  )
}

/** Texto pegado, línea a línea. En los pasos, el número del principio se destaca. */
function RecipeText({ title, text, onEdit, steps = false }: { title: string; text: string | null; onEdit: () => void; steps?: boolean }) {
  const lines = (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  return (
    <section>
      <h3 className="mb-3 text-[21px]" style={DISPLAY}>
        {title}
      </h3>
      {lines.length === 0 && (
        <button type="button" className={linkButton} onClick={onEdit}>
          Pegar el texto
        </button>
      )}
      <div className={`flex flex-col break-words text-[17px] ${steps ? 'gap-4 leading-[1.6]' : 'divide-y divide-[#EFE5D0] leading-snug'}`}>
        {lines.map((line, index) => {
          const numbered = steps ? line.match(/^(\d{1,2})[.)]\s+(.+)$/) : null
          if (!numbered)
            return (
              <p key={index} className={steps ? '' : 'py-2.5'}>
                {line}
              </p>
            )
          return (
            <p key={index} className="flex gap-3">
              <span className="mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#5A1620] text-[15px] font-semibold text-[#FBF6EA]">{numbered[1]}</span>
              <span className="min-w-0">{numbered[2]}</span>
            </p>
          )
        })}
      </div>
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
    <li className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-[#E1D4B8] sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p>
          <span className="block text-[17px] font-semibold">{shortDate(entry.date)}</span>
          {(cost != null || entry.purchaseId) && (
            <span className="block text-[15px] tabular-nums text-[#6E5D52]">
              {[cost != null && `${euros(cost)}${approximate ? ' aprox.' : ''}`, entry.purchaseId && 'botella de casa'].filter(Boolean).join(', ')}
            </span>
          )}
        </p>
        <button type="button" className={`${linkButton} -my-2`} onClick={onOpen} aria-label={`Editar la entrada del ${shortDate(entry.date)}`}>
          Editar
        </button>
      </div>
      {entry.opinions.map((opinion) => (
        <div key={opinion.userId} className="text-[16px] leading-relaxed">
          <p className="flex items-center gap-2">
            {several && <span className="font-semibold">{names[opinion.userId] ?? 'Otra persona'}</span>}
            <Rating value={opinion.rating} />
          </p>
          {opinion.comment && <p className="whitespace-pre-wrap">{opinion.comment}</p>}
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
