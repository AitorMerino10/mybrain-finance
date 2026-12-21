'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { THEMES } from '@/components/AppSwitcher'
import type { SectionSharing, SharedSection } from '@/lib/mybrain/sharing'
import { setSectionShared } from '@/lib/mybrain/section-share'

/** Huecos de la cabecera (MyBrainShell) donde se pintan el selector y el aviso. */
export const PEOPLE_SLOT = 'section-people'
export const NOTICE_SLOT = 'section-notice'

const COPY: Record<SharedSection, { share: string; hint: string; title: string; viewing: (name: string) => string }> = {
  relojes: {
    title: 'Ver los relojes de',
    share: 'Compartir mis relojes',
    hint: 'Tu familia podrá ver tus marcas, modelos y listas, pero no cambiarlos.',
    viewing: (name) => `Estás viendo los relojes de ${name}`,
  },
  inversiones: {
    title: 'Ver las inversiones de',
    share: 'Compartir mis inversiones',
    hint: 'Tu familia podrá ver todo: importes, movimientos, señales y tesis. No podrá cambiar nada.',
    viewing: (name) => `Estás viendo las inversiones de ${name}`,
  },
  ropa: {
    title: 'Ver la moda de',
    share: 'Compartir mi moda',
    hint: 'Tu familia podrá ver tus marcas y lo que hay en Descubrir, buscarte marcas y añadírtelas, pero no cambiar ni borrar las que tienes.',
    viewing: (name) => `Estás viendo la moda de ${name}`,
  },
}

/** Selector de la cabecera: de quién se ven los datos y si yo comparto los míos. */
export default function SectionPeople({ sharing }: { sharing: SectionSharing }) {
  const { section, userId, ownerId, ownerName, readOnly, members, familyIds } = sharing
  const router = useRouter()
  const pathname = usePathname()
  const [slots, setSlots] = useState<{ people: HTMLElement | null; notice: HTMLElement | null }>({ people: null, notice: null })
  const [open, setOpen] = useState(false)
  const [shared, setShared] = useState(sharing.isShared)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const ref = useRef<HTMLDivElement>(null)
  const theme = THEMES[section]
  const copy = COPY[section]

  useEffect(() => {
    setSlots({ people: document.getElementById(PEOPLE_SLOT), notice: document.getElementById(NOTICE_SLOT) })
  }, [])
  useEffect(() => setShared(sharing.isShared), [sharing.isShared])

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  if (members.length === 0 || !slots.people) return null

  const show = (id: string) => {
    setOpen(false)
    if (id === ownerId) return
    startTransition(() => router.push(id === userId ? pathname : `${pathname}?ver=${id}`))
  }

  async function toggle() {
    const next = !shared
    setShared(next)
    setSaving(true)
    setError(null)
    try {
      await setSectionShared(section, userId, familyIds, next)
      router.refresh()
    } catch {
      setShared(!next)
      setError('No se ha podido guardar. Prueba otra vez.')
    } finally {
      setSaving(false)
    }
  }

  const people = [{ id: userId, name: 'Yo', shares: true }, ...members]

  return (
    <>
      {createPortal(
        <div className="relative" ref={ref}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={`${copy.title} ${readOnly ? ownerName : 'mí'}. Cambiar de persona o compartir`}
            className="flex h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-opacity hover:opacity-85"
            style={{ color: theme.text, borderColor: theme.sub, opacity: pending ? 0.6 : undefined }}
          >
            <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="8" r="4" />
              <path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" />
            </svg>
            <span className="max-w-[110px] truncate">{readOnly ? ownerName : 'Yo'}</span>
            <svg className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
          {open && (
            <div
              className="absolute right-0 top-full z-[60] mt-2 w-72 overflow-hidden rounded-xl border shadow-xl"
              style={{ background: theme.menuBg, borderColor: theme.border, color: theme.menuText }}
            >
              <p className="px-4 pb-1 pt-3 text-xs opacity-70">{copy.title}</p>
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.shares}
                  aria-current={p.id === ownerId ? 'true' : undefined}
                  onClick={() => show(p.id)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm font-semibold disabled:font-normal"
                  style={{ background: p.id === ownerId ? theme.menuActive : undefined }}
                >
                  <span className={`truncate ${p.shares ? '' : 'opacity-70'}`}>{p.name}</span>
                  <span className="shrink-0 text-xs font-normal opacity-70">{p.id === ownerId ? 'viendo' : p.shares ? '' : 'no lo comparte'}</span>
                </button>
              ))}
              <div className="border-t px-4 py-3" style={{ borderColor: theme.border }}>
                <button type="button" role="switch" aria-checked={shared} disabled={saving} onClick={toggle} className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left text-sm font-semibold">
                  {copy.share}
                  <span
                    className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                    style={{ background: shared ? '#2E7D5B' : 'rgba(18,20,24,0.28)' }}
                    aria-hidden
                  >
                    <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${shared ? 'translate-x-5' : ''}`} />
                  </span>
                </button>
                <p className="mt-1 text-xs leading-snug opacity-75">{copy.hint}</p>
                {error && (
                  <p role="alert" className="mt-2 text-xs font-medium text-[#A3442F]">
                    {error}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>,
        slots.people,
      )}
      {readOnly &&
        slots.notice &&
        createPortal(
          <div className="border-t" style={{ borderColor: 'rgba(128,128,128,0.35)', color: theme.text }}>
            <div className="mx-auto flex min-h-[44px] max-w-[1440px] items-center justify-between gap-3 px-4 text-[13px] sm:px-6 lg:px-8">
              <span>{copy.viewing(ownerName)}</span>
              <button type="button" onClick={() => show(userId)} className="min-h-[44px] shrink-0 font-semibold underline underline-offset-4">
                Volver a lo mío
              </button>
            </div>
          </div>,
          slots.notice,
        )}
    </>
  )
}
