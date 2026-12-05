import type { WatchTag } from './types'
import { createTag } from './mutations'

/** Convierte nombres en ids, creando los que falten. */
export async function resolveTagIds(kind: 'style' | 'complication', names: string[], existing: WatchTag[]) {
  const ids: string[] = []
  for (const name of names) {
    const found = existing.find((t) => t.kind === kind && t.name.toLowerCase() === name.toLowerCase())
    ids.push(found ? found.id : await createTag(kind, name))
  }
  return ids
}

export function tagNames(ids: string[], tags: WatchTag[], kind: 'style' | 'complication') {
  return ids
    .map((id) => tags.find((t) => t.id === id))
    .filter((t): t is WatchTag => !!t && t.kind === kind)
    .map((t) => t.name)
}
