'use client'

import type { WatchBrand, WatchData, WatchModel } from '@/lib/watches/types'
import { MOVEMENTS, countryName, formatPrice } from '@/lib/watches/constants'
import { tagNames } from '@/lib/watches/tags'
import { Chip, MONO, Photo, Sheet, WebLink } from './ui'
import { ModelRowContent } from './ModelRow'

/** Fichas para mirar, sin formulario: se usan al ver los relojes de otra persona de la familia. */

const labelClass = 'text-[11px] uppercase tracking-[0.06em] text-[#56645A]'

export function BrandView({ brand, data, onClose, onOpenModel }: { brand: WatchBrand | null; data: WatchData; onClose: () => void; onOpenModel: (id: string) => void }) {
  if (!brand) return null
  const models = data.models.filter((m) => m.brandId === brand.id)
  const lists = data.lists.filter((l) => l.items.some((i) => i.brandId === brand.id))
  return (
    <Sheet open onClose={onClose} title={brand.name}>
      <div className="flex flex-col gap-5 pb-2 pt-2">
        <div className="flex flex-wrap gap-1.5">
          {brand.countryCode && <Chip>{countryName(brand.countryCode)}</Chip>}
          {brand.type && <Chip tone={brand.type === 'classic' ? 'olive' : 'lume'}>{brand.type === 'classic' ? 'Clásica' : 'Microbrand'}</Chip>}
          {brand.minPrice != null && <Chip>Desde {formatPrice(brand.minPrice)}</Chip>}
          {tagNames(brand.tagIds, data.tags, 'style').map((s) => (
            <Chip key={s}>{s}</Chip>
          ))}
          {lists.map((l) => (
            <Chip key={l.id} tone="lume">{l.name}</Chip>
          ))}
        </div>
        {brand.note && <p className="text-[15px] leading-relaxed">{brand.note}</p>}
        {brand.url && (
          <div>
            <WebLink url={brand.url} label="Ver en la web" />
          </div>
        )}
        {models.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className={labelClass} style={{ fontFamily: MONO }}>Modelos ({models.length})</h3>
            {models.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onOpenModel(m.id)}
                className="flex items-center gap-3 rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] p-2 pr-3 hover:bg-[#F1EBDD]"
              >
                <ModelRowContent model={m} data={data} showBrand={false} />
              </button>
            ))}
          </section>
        )}
      </div>
    </Sheet>
  )
}

export function ModelView({ model, data, onClose }: { model: WatchModel | null; data: WatchData; onClose: () => void }) {
  if (!model) return null
  const brand = data.brands.find((b) => b.id === model.brandId)?.name ?? ''
  const s = model.specs
  const facts: [string, string | null][] = [
    ['Precio', formatPrice(model.price)],
    ['Movimiento', MOVEMENTS.find((x) => x.value === model.movement)?.label ?? null],
    ['Diámetro', model.diameterMm != null ? `${model.diameterMm} mm` : null],
    ['Año', model.year != null ? String(model.year) : null],
    ['Referencia', model.reference],
    ['Calibre', s.caliber],
    ['Reserva de marcha', s.powerReserveH != null ? `${s.powerReserveH} h` : null],
    ['Resistencia al agua', s.waterResistanceM != null ? `${s.waterResistanceM} m` : null],
    ['Grosor', s.thicknessMm != null ? `${s.thicknessMm} mm` : null],
    ['Entre asas', s.lugWidthMm != null ? `${s.lugWidthMm} mm` : null],
    ['Caja', s.caseMaterial],
    ['Cristal', s.crystal],
  ]
  return (
    <Sheet open onClose={onClose} title={`${brand} ${model.name}`.trim()}>
      <div className="flex flex-col gap-5 pb-2 pt-2">
        {model.photoUrl && (
          <div className="overflow-hidden rounded-[10px]">
            <Photo url={model.photoUrl} alt={`${brand} ${model.name}`} height="h-64" />
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {model.isOwned && <Chip tone="solid">Lo tiene</Chip>}
          {data.lists
            .filter((l) => l.items.some((i) => i.modelId === model.id))
            .map((l) => (
              <Chip key={l.id} tone="lume">{l.name}</Chip>
            ))}
          {[...tagNames(model.tagIds, data.tags, 'complication'), ...tagNames(model.tagIds, data.tags, 'style')].map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
        </div>
        {model.note && <p className="text-[15px] leading-relaxed">{model.note}</p>}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {facts
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt className={labelClass} style={{ fontFamily: MONO }}>{label}</dt>
                <dd className="mt-0.5 text-[15px]">{value}</dd>
              </div>
            ))}
        </dl>
        {model.url && (
          <div>
            <WebLink url={model.url} label="Ver en la web" />
          </div>
        )}
      </div>
    </Sheet>
  )
}
