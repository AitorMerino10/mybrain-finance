'use client'

import { useEffect, useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import { LISTS, TRIED, WANT, statusLabel } from '@/lib/gastro/constants'
import { deleteOption, renameOption, saveSpace } from '@/lib/gastro/mutations'
import type { GastroConfig, GastroData, GastroOption } from '@/lib/gastro/types'
import { NewOption } from './OptionSelect'
import { SpaceChoice } from './SpaceChoice'
import { DISPLAY, ErrorText, Icon, inputClass, primaryButton, softButton } from './ui'

export function SettingsTab({ data, config, familyId, userId }: { data: GastroData; config: GastroConfig; familyId: string; userId: string }) {
  const section = useSectionRefresh()
  const [draft, setDraft] = useState(config)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => setDraft(config), [config])
  const spaceChanged = draft.familyId !== config.familyId
  const changed = spaceChanged || draft.cellar !== config.cellar

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await saveSpace(userId, draft)
      await section.refresh()
    } catch {
      setError('No se ha podido guardar. Prueba otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h2 className="text-[24px]" style={{ fontFamily: DISPLAY }}>
          Cómo lo usas
        </h2>
        <SpaceChoice value={draft} onChange={setDraft} familyId={familyId} familyHasCommon={!config.familyId && data.familyHasCommon} />
        {spaceChanged && (
          <p className="text-[15px] leading-snug">
            {draft.familyId
              ? 'Tus fichas pasarán al Gastro común: tu familia podrá verlas y cambiarlas.'
              : 'Las fichas que creaste tú pasan a ser solo tuyas y tu familia deja de verlas. Las que crearon otros se quedan en el común.'}
          </p>
        )}
        <ErrorText>{error}</ErrorText>
        {changed && (
          <button type="button" className={`${primaryButton} self-start`} onClick={save} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-[24px]" style={{ fontFamily: DISPLAY }}>
            Tus listas
          </h2>
          <p className="mt-1 text-[16px] text-[#6E5D52]">Toca una opción para cambiarle el nombre o quitarla. El cambio de nombre llega a todas las fichas.</p>
        </div>
        <div className="grid gap-x-10 gap-y-8 pt-2 md:grid-cols-2">
          {LISTS.map((list) => (
            <ListEditor key={list.key} list={list} options={data.options} config={config} />
          ))}
        </div>
      </section>
    </div>
  )
}

function ListEditor({ list, options, config }: { list: (typeof LISTS)[number]; options: GastroOption[]; config: GastroConfig }) {
  const [editing, setEditing] = useState<GastroOption | null>(null)
  const [adding, setAdding] = useState(false)
  const own = options.filter((option) => option.list === list.key)
  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="text-[17px] font-semibold">{list.title}</h3>
      {list.hint && <p className="text-[15px] leading-snug text-[#6E5D52]">{list.hint}</p>}
      <div className="flex flex-wrap gap-2">
        {list.key === 'status' &&
          [WANT, TRIED].map((status) => (
            <span key={status} className="inline-flex min-h-[44px] items-center rounded-full bg-[#EFE5D0] px-4 text-[15px]">
              {statusLabel(status)}
            </span>
          ))}
        {own.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-expanded={editing?.id === option.id}
            onClick={() => {
              setAdding(false)
              setEditing(editing?.id === option.id ? null : option)
            }}
            className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-[15px] ${editing?.id === option.id ? 'border-[#5C6630] bg-[#E7E9D2]' : 'border-[#DDD0B8] bg-white hover:bg-[#F6EFDF]'}`}
          >
            {option.name}
          </button>
        ))}
        {!adding && (
          <button
            type="button"
            onClick={() => {
              setEditing(null)
              setAdding(true)
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-[#5A1620] hover:bg-[#F3EAD6]"
          >
            <Icon name="plus" className="h-4 w-4" />
            Añadir
          </button>
        )}
      </div>
      {adding && <NewOption list={list.key} options={options} config={config} onCreated={() => setAdding(false)} onCancel={() => setAdding(false)} />}
      {editing && <OptionEditor key={editing.id} option={editing} siblings={own} onDone={() => setEditing(null)} />}
    </div>
  )
}

function OptionEditor({ option, siblings, onDone }: { option: GastroOption; siblings: GastroOption[]; onDone: () => void }) {
  const section = useSectionRefresh()
  const [name, setName] = useState(option.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await section.refresh()
      onDone()
    } catch {
      setError('No se ha podido guardar. Prueba otra vez.')
      setBusy(false)
    }
  }
  const rename = () => {
    const clean = name.trim()
    if (!clean || clean === option.name) return onDone()
    if (siblings.some((other) => other.id !== option.id && other.name.toLowerCase() === clean.toLowerCase())) return setError('Ya hay una opción con ese nombre.')
    void run(() => renameOption(option.id, clean))
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-[#F3EAD6] p-3">
      <input
        className={inputClass}
        value={name}
        maxLength={40}
        aria-label={`Nombre de ${option.name}`}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && rename()}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={softButton} onClick={rename} disabled={busy}>
          Cambiar nombre
        </button>
        <button type="button" className={`${softButton} !text-[#8A2F1C]`} onClick={() => run(() => deleteOption(option.id))} disabled={busy}>
          Quitar de la lista
        </button>
      </div>
      <p className="text-[14px] leading-snug text-[#6E5D52]">Si la quitas, las fichas que ya la tienen la conservan.</p>
      {error && <p role="alert" className="text-[14px] text-[#7A2412]">{error}</p>}
    </div>
  )
}
