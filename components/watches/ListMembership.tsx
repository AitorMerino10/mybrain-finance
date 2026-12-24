'use client'

import { useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { WatchList } from '@/lib/watches/types'
import { addToList, removeListItem } from '@/lib/watches/mutations'
import { ToggleChip } from './ui'

export function ListMembership({ lists, target }: { lists: WatchList[]; target: { brandId?: string; modelId?: string } }) {
  const section = useSectionRefresh()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (lists.length === 0) return <p className="text-sm text-[#56645A]">Todavía no tienes listas.</p>

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {lists.map((list) => {
          const item = list.items.find((i) =>
            target.brandId ? i.brandId === target.brandId : i.modelId === target.modelId,
          )
          return (
            <ToggleChip
              key={list.id}
              active={!!item}
              onClick={async () => {
                if (busy) return
                setBusy(list.id)
                setError(null)
                try {
                  if (item) await removeListItem(item.id)
                  else await addToList(list.id, target, list.items.length)
                  section.refresh()
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'No se pudo actualizar la lista')
                } finally {
                  setBusy(null)
                }
              }}
            >
              {item ? '✓ ' : '+ '}
              {list.name}
            </ToggleChip>
          )
        })}
      </div>
      {error && <p className="text-sm text-[#9A3F12]">{error}</p>}
    </div>
  )
}
