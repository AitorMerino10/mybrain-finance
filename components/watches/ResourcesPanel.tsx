'use client'

import { useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { WatchResource } from '@/lib/watches/types'
import { RESOURCE_KINDS } from '@/lib/watches/constants'
import { deleteResource, saveResource } from '@/lib/watches/mutations'
import { Field, Sheet, ToggleChip, WebLink, ghostButton, inputClass, primaryButton, SERIF } from './ui'

export function ResourcesPanel({ resources, readOnly = false }: { resources: WatchResource[]; readOnly?: boolean }) {
  const section = useSectionRefresh()
  const [editing, setEditing] = useState<WatchResource | 'new' | null>(null)
  const [name, setName] = useState('')
  const [kind, setKind] = useState('book')
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)

  function open(r: WatchResource | 'new') {
    setEditing(r)
    setName(r === 'new' ? '' : r.name)
    setKind(r === 'new' ? 'book' : r.kind)
    setNote(r === 'new' ? '' : r.note ?? '')
    setUrl(r === 'new' ? '' : r.url ?? '')
    setError(null)
  }

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn()
      setEditing(null)
      section.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {RESOURCE_KINDS.map((k) => {
        const items = resources.filter((r) => r.kind === k.value)
        if (!items.length) return null
        return (
          <section key={k.value} className="flex flex-col gap-2">
            <h3 className="text-[11px] uppercase tracking-[0.08em] text-[#56645A]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              {k.label}
            </h3>
            {items.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-[10px] border border-[rgba(27,42,34,0.16)] bg-[#FBF8F1] px-3.5 py-2.5">
                <button type="button" onClick={() => open(r)} disabled={readOnly} className="min-w-0 flex-1 text-left">
                  <span className="block text-[20px] font-semibold" style={{ fontFamily: SERIF }}>{r.name}</span>
                  {r.note && <span className="block text-[13px] text-[#56645A]">{r.note}</span>}
                </button>
                <WebLink url={r.url} label="Abrir" />
              </div>
            ))}
          </section>
        )
      })}
      {resources.length === 0 && <p className="text-sm text-[#56645A]">Sin recursos todavía.</p>}
      {!readOnly && (
        <button type="button" className={ghostButton} onClick={() => open('new')}>
          + Añadir recurso
        </button>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo recurso' : 'Recurso'}>
        <div className="flex flex-col gap-4 pt-2">
          <Field label="Nombre">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Tipo">
            <div className="flex flex-wrap gap-2">
              {RESOURCE_KINDS.map((k) => (
                <ToggleChip key={k.value} active={kind === k.value} onClick={() => setKind(k.value)}>
                  {k.label}
                </ToggleChip>
              ))}
            </div>
          </Field>
          <Field label="Nota">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Field label="Web">
            <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://…" />
          </Field>
          {error && <p className="text-sm text-[#9A3F12]">{error}</p>}
          <div className="flex justify-between gap-2 pb-2">
            {editing && editing !== 'new' ? (
              <button type="button" className={ghostButton} onClick={() => window.confirm('¿Borrar este recurso?') && run(() => deleteResource(editing.id))}>
                Borrar
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className={primaryButton}
              disabled={!name.trim()}
              onClick={() => run(() => saveResource(editing === 'new' || !editing ? null : editing.id, { name, kind, note, url }))}
            >
              Guardar
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
