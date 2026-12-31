'use client'

import type { GastroConfig } from '@/lib/gastro/types'

/** Común o individual, y botellas en casa sí o no. */
export function SpaceChoice({ value, onChange, familyId, familyHasCommon }: { value: GastroConfig; onChange: (value: GastroConfig) => void; familyId: string; familyHasCommon: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Quién lo ve" className="grid gap-3 sm:grid-cols-2">
        <Choice
          selected={Boolean(value.familyId)}
          onClick={() => onChange({ ...value, familyId })}
          title="Común"
          text={`Toda la familia ve, añade y cambia lo mismo. Cada uno pone su nota y su comentario.${familyHasCommon ? ' Tu familia ya tiene uno.' : ''}`}
        />
        <Choice selected={!value.familyId} onClick={() => onChange({ ...value, familyId: null })} title="Individual" text="Solo lo ves tú." />
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value.cellar}
        onClick={() => onChange({ ...value, cellar: !value.cellar })}
        className="flex min-h-[64px] items-center justify-between gap-4 rounded-xl border border-[#DDD0B8] bg-white px-4 py-3 text-left"
      >
        <span>
          <span className="block text-[17px] font-semibold">Botellas en casa</span>
          <span className="block text-[15px] text-[#6E5D52]">Llevar la cuenta de las que quedan, dentro de Vinos.</span>
        </span>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${value.cellar ? 'bg-[#5C6630]' : 'bg-[#BFB09A]'}`} aria-hidden>
          <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${value.cellar ? 'translate-x-5' : ''}`} />
        </span>
      </button>
    </div>
  )
}

function Choice({ selected, onClick, title, text }: { selected: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex flex-col gap-1 rounded-xl border-2 bg-white p-4 text-left ${selected ? 'border-[#5C6630]' : 'border-[#E5DAC5]'}`}
    >
      <span className="flex items-center gap-2.5 text-[17px] font-semibold">
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-[#5C6630]' : 'border-[#9C8B7A]'}`} aria-hidden>
          {selected && <span className="h-2.5 w-2.5 rounded-full bg-[#5C6630]" />}
        </span>
        {title}
      </span>
      <span className="text-[15px] leading-snug text-[#6E5D52]">{text}</span>
    </button>
  )
}
