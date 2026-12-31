'use client'

import { useMemo, useState } from 'react'
import { averageRating, bottlesLeft, coverPhoto, plain, shortDate, spending, euros } from '@/lib/gastro/calc'
import { KINDS, TRIED, WANT } from '@/lib/gastro/constants'
import type { GastroItem, GastroKind, GastroListKey, GastroOption } from '@/lib/gastro/types'
import { HomeBottles } from './HomeBottles'
import { MapView } from './MapView'
import { Cover, DISPLAY, Icon, ItemRating, Pill, StatusBadge, inputClass, primaryButton } from './ui'

const selectClass = 'h-11 max-w-[220px] shrink-0 rounded-lg border border-[#DDD0B8] bg-white px-3 text-[15px] text-[#2B1B17] outline-none focus:border-[#5C6630]'

const EMPTY: Record<GastroKind, string> = {
  recipe: 'Apunta un plato que queráis probar o uno que ya os salga bien.',
  wine: 'Apunta un vino que os hayan recomendado o uno que ya os guste.',
  restaurant: 'Apunta un sitio al que queráis ir o uno al que volveríais.',
}

export function ItemsTab({
  kind,
  items,
  options,
  cellar,
  onOpen,
  onAdd,
  onOpenBottle,
}: {
  kind: GastroKind
  items: GastroItem[]
  options: GastroOption[]
  cellar: boolean
  onOpen: (id: string) => void
  onAdd: () => void
  onOpenBottle: (item: GastroItem) => void
}) {
  const copy = KINDS[kind]
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [type, setType] = useState('')
  const [country, setCountry] = useState('')
  const [tag, setTag] = useState('')
  const [atHome, setAtHome] = useState(false)
  const [view, setView] = useState<'list' | 'map'>('list')
  const [order, setOrder] = useState<'recent' | 'rating' | 'name'>('recent')

  const own = useMemo(() => items.filter((item) => item.kind === kind), [items, kind])
  const names = (list: GastroListKey, used: (item: GastroItem) => (string | null)[]) => {
    const present = new Set(own.flatMap(used))
    const listed = options.filter((option) => option.list === list).map((option) => option.name)
    return [...listed, ...Array.from(present).filter((name): name is string => Boolean(name) && !listed.includes(name!))].filter((name) => present.has(name))
  }
  const statuses = names('status', (item) => [item.status]).filter((name) => name !== WANT && name !== TRIED)
  const types = names(copy.typeList, (item) => [item.type])
  const countries = names('country', (item) => [item.country])
  const tags = names('tag', (item) => item.tags)
  const count = (value: string) => own.filter((item) => item.status === value).length

  const shown = useMemo(() => {
    const q = plain(query)
    const list = own.filter(
      (item) =>
        (!atHome || bottlesLeft(item) > 0) &&
        (!status || item.status === status) &&
        (!type || item.type === type) &&
        (!country || item.country === country) &&
        (!tag || item.tags.includes(tag)) &&
        (!q || plain([item.name, item.type, item.country, item.address, item.note, item.ingredients, ...item.tags].filter(Boolean).join(' ')).includes(q)),
    )
    if (order === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    if (order === 'rating') return [...list].sort((a, b) => (averageRating(b) ?? 0) - (averageRating(a) ?? 0))
    return list
  }, [own, query, atHome, status, type, country, tag, order])

  if (own.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 py-10 sm:items-center sm:text-center">
        <Icon name={kind} className="h-12 w-12 text-[#5C6630]" />
        <h2 className="text-[26px] leading-tight" style={DISPLAY}>
          Aún no hay {copy.plural.toLowerCase()}
        </h2>
        <p className="max-w-md text-[17px] text-[#6E5D52]">{EMPTY[kind]}</p>
        <button type="button" className={primaryButton} onClick={onAdd}>
          {copy.add}
        </button>
      </div>
    )
  }

  const bottles = own.reduce((sum, item) => sum + bottlesLeft(item), 0)
  const filtering = Boolean(query || atHome || status || type || country || tag)
  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Pill
          active={!status && !atHome}
          onClick={() => {
            setStatus(null)
            setAtHome(false)
          }}
        >
          Todo {own.length}
        </Pill>
        <Pill active={status === WANT} onClick={() => setStatus(status === WANT ? null : WANT)}>
          Queremos probar {count(WANT)}
        </Pill>
        <Pill active={status === TRIED} onClick={() => setStatus(status === TRIED ? null : TRIED)}>
          {copy.tried} {count(TRIED)}
        </Pill>
        {kind === 'wine' && cellar && (
          <Pill active={atHome} onClick={() => setAtHome(!atHome)}>
            En casa, {bottles === 1 ? '1 botella' : `${bottles} botellas`}
          </Pill>
        )}
        {statuses.map((name) => (
          <Pill key={name} active={status === name} onClick={() => setStatus(status === name ? null : name)}>
            {name} {count(name)}
          </Pill>
        ))}
      </div>
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 lg:w-80">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#6E5D52]" />
            <input
              type="search"
              className={`${inputClass} !pl-11`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={kind === 'recipe' ? 'Busca por nombre o ingrediente' : 'Buscar'}
              aria-label={`Buscar en ${copy.plural.toLowerCase()}`}
            />
          </div>
          {kind !== 'recipe' && (
            <div role="group" aria-label="Cómo verlo" className="flex shrink-0 rounded-lg bg-[#EFE5D0] p-0.5">
              {(['list', 'map'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className={`flex h-11 items-center gap-1.5 rounded-md px-3 text-[15px] font-medium ${view === option ? 'bg-white shadow-sm' : 'text-[#6E5D52]'}`}
                >
                  <Icon name={option === 'list' ? 'list' : 'pin'} className="hidden h-4 w-4 sm:block" />
                  {option === 'list' ? 'Lista' : 'Mapa'}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
          <Filter label={copy.typeLabel} value={type} names={types} onChange={setType} />
          <Filter label="País" value={country} names={countries} onChange={setCountry} />
          <Filter label="Etiqueta" value={tag} names={tags} onChange={setTag} />
          {view === 'list' && (
            <select className={selectClass} value={order} onChange={(event) => setOrder(event.target.value as typeof order)} aria-label="Ordenar">
              <option value="recent">Lo último añadido</option>
              <option value="rating">Mejor nota</option>
              <option value="name">Por nombre</option>
            </select>
          )}
        </div>
      </div>

      {shown.length === 0 && (
        <div className="py-8 text-[16px]">
          <p>{atHome && bottles === 0 ? 'No queda ninguna botella en casa. Cuando compréis, abre el vino y pulsa «Añadir botellas».' : 'Nada coincide con lo que buscas.'}</p>
          {filtering && (
            <button
              type="button"
              className="mt-1 min-h-[44px] font-medium text-[#5A1620] underline underline-offset-4"
              onClick={() => {
                setQuery('')
                setAtHome(false)
                setStatus(null)
                setType('')
                setCountry('')
                setTag('')
              }}
            >
              Quitar filtros
            </button>
          )}
        </div>
      )}
      {shown.length > 0 && kind !== 'recipe' && view === 'map' && <MapView kind={kind} items={shown} all={own} onOpen={onOpen} />}
      {view === 'list' && atHome && shown.length > 0 && <HomeBottles wines={shown} onOpen={onOpen} onOpenBottle={onOpenBottle} />}
      {view === 'list' && !atHome && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {shown.map((item) => (
            <li key={item.id}>
              <Card item={item} onOpen={() => onOpen(item.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Filter({ label, value, names, onChange }: { label: string; value: string; names: string[]; onChange: (value: string) => void }) {
  if (names.length === 0) return null
  return (
    <select className={selectClass} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {names.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  )
}

function Card({ item, onOpen }: { item: GastroItem; onOpen: () => void }) {
  const photo = coverPhoto(item)?.url
  const spent = spending(item)
  const left = bottlesLeft(item)
  const facts = [item.type, item.country, item.kind === 'wine' && item.price != null ? euros(item.price) : null].filter(Boolean).join(' · ')
  const history = item.entries.length
    ? [KINDS[item.kind].entries(item.entries.length), item.kind === 'restaurant' && spent ? `${euros(spent.average)} de media` : `última el ${shortDate(item.entries[0].date)}`].join(', ')
    : null
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full overflow-hidden rounded-xl bg-white text-left ring-1 ring-[#E5DAC5] transition-shadow hover:shadow-[0_6px_20px_-8px_rgba(74,18,24,0.35)]"
    >
      {photo && <Cover url={photo} kind={item.kind} alt="" className="min-h-[128px] w-28 shrink-0 self-stretch sm:w-32" />}
      <span className="flex min-w-0 flex-1 flex-col gap-1 p-4">
        <span className="flex items-start justify-between gap-2">
          <span className="line-clamp-2 text-[19px] leading-snug" style={DISPLAY}>
            {item.name}
          </span>
          <ItemRating item={item} />
        </span>
        {facts && <span className="text-[16px]">{facts}</span>}
        {item.kind === 'restaurant' && item.address && <span className="line-clamp-1 text-[15px] text-[#6E5D52]">{item.address}</span>}
        <span className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-2 text-[14px] text-[#6E5D52]">
          <StatusBadge status={item.status} />
          {history && <span>{history}</span>}
          {left > 0 && <span className="font-medium text-[#3E4520]">{left === 1 ? '1 en casa' : `${left} en casa`}</span>}
        </span>
      </span>
    </button>
  )
}
