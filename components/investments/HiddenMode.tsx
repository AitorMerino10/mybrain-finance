'use client'

import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { PIN_RE, checkDevice, checkPin, deviceCheckAvailable, getLock, registerDevice, registerPin, type DeviceLock } from '@/lib/investments/device-lock'
import { setHidden, useHidden } from '@/lib/investments/hidden'
import { Card, CardTitle, Field, Sheet, ghostButton, inputClass, primaryButton } from './ui'

const DEVICE_LABEL = 'Face ID, huella o código del dispositivo'

function Eye({ off = false }: { off?: boolean }) {
  return (
    <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 20L20 4" />}
    </svg>
  )
}

function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-[rgba(230,160,30,0.14)] p-3 text-[13px] text-[#6B4700]">
      {children}
    </p>
  )
}

const pinInput = {
  type: 'password',
  inputMode: 'numeric',
  autoComplete: 'off',
  maxLength: 8,
  className: `${inputClass} text-center text-[20px] tracking-[0.4em]`,
} as const

/** Elegir cómo se desbloquea. Sirve la primera vez que se oculta y para cambiarlo en Configuración. */
function LockSetup({ onDone }: { onDone: () => void }) {
  const [device, setDevice] = useState<boolean | null>(null)
  const [withPin, setWithPin] = useState(false)
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    deviceCheckAvailable().then(setDevice)
  }, [])

  const run = async (fn: () => Promise<void>, message: string) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      onDone()
    } catch {
      setError(message)
    } finally {
      setBusy(false)
    }
  }
  const submitPin = (e: FormEvent) => {
    e.preventDefault()
    if (!PIN_RE.test(pin)) return setError('El código tiene que tener entre 4 y 8 números.')
    if (pin !== repeat) return setError('Los dos códigos no son iguales.')
    run(() => registerPin(pin), 'No se ha podido guardar el código en este dispositivo.')
  }

  if (device == null) return <p className="py-6 text-center text-sm text-[#5E636E]">Un momento…</p>
  const showPin = withPin || !device
  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorText>{error}</ErrorText>}
      {!showPin ? (
        <>
          <button
            type="button"
            disabled={busy}
            className={primaryButton}
            onClick={() => run(registerDevice, 'No se ha podido activar. Prueba otra vez o usa un código propio.')}
          >
            {busy ? 'Esperando…' : `Usar ${DEVICE_LABEL}`}
          </button>
          <button type="button" disabled={busy} className={ghostButton} onClick={() => { setError(null); setWithPin(true) }}>
            Usar un código propio
          </button>
          <p className="text-[12.5px] text-[#5E636E]">El dispositivo te pedirá guardar una llave de acceso para mybrain. Si la cara o la huella fallan, vale el código del iPhone o la contraseña del Mac.</p>
        </>
      ) : (
        <form onSubmit={submitPin} className="flex flex-col gap-3">
          <Field label="Código (de 4 a 8 números)">
            <input {...pinInput} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Repite el código">
            <input {...pinInput} value={repeat} onChange={(e) => setRepeat(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Guardando…' : 'Guardar código'}
          </button>
          {device && (
            <button type="button" className="text-[13px] underline" onClick={() => { setError(null); setWithPin(false) }}>
              Mejor con {DEVICE_LABEL}
            </button>
          )}
          <p className="text-[12.5px] text-[#5E636E]">Este código solo vale en este dispositivo.</p>
        </form>
      )}
    </div>
  )
}

function Unlock({ lock, onDone }: { lock: DeviceLock | null; onDone: () => void }) {
  const [device, setDevice] = useState(false)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(lock?.type === 'pin' ? null : 'No se ha podido comprobar que eres tú.')
  useEffect(() => {
    deviceCheckAvailable().then(setDevice)
  }, [])

  const run = async (fn: () => Promise<string | null | void>) => {
    setBusy(true)
    setError(null)
    try {
      const message = await fn()
      if (message) setError(message)
      else onDone()
    } catch {
      setError('No se ha podido comprobar que eres tú.')
    } finally {
      setBusy(false)
      setPin('')
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorText>{error}</ErrorText>}
      {lock?.type === 'pin' ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => checkPin(lock, pin))
          }}
        >
          <Field label="Tu código">
            <input {...pinInput} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <button type="submit" disabled={busy || pin.length < 4} className={primaryButton}>
            {busy ? 'Comprobando…' : 'Mostrar importes'}
          </button>
        </form>
      ) : (
        <button type="button" disabled={busy} className={primaryButton} onClick={() => run(() => (lock ? checkDevice(lock) : registerDevice()))}>
          {busy ? 'Esperando…' : 'Probar otra vez'}
        </button>
      )}
      {/* Crear una llave nueva también pide la cara, la huella o el código del dispositivo: no es un atajo. */}
      {lock && device && (
        <button type="button" disabled={busy} className="text-[13px] underline disabled:opacity-50" onClick={() => run(registerDevice)}>
          {lock.type === 'pin' ? `¿Has olvidado el código? Usa ${DEVICE_LABEL}` : '¿Has borrado la llave de acceso? Crea otra'}
        </button>
      )}
    </div>
  )
}

/** Botón de la cabecera: oculta los importes con un toque y pide cara, huella o código para volver a verlos. */
export function HiddenToggle() {
  const hidden = useHidden()
  const [sheet, setSheet] = useState<'setup' | 'unlock' | null>(null)
  const [busy, setBusy] = useState(false)

  const onClick = async () => {
    const lock = getLock()
    if (!hidden) {
      if (lock) setHidden(true)
      else setSheet('setup')
      return
    }
    if (lock?.type === 'pin') return setSheet('unlock')
    setBusy(true)
    try {
      if (lock) await checkDevice(lock)
      // Se han borrado los datos de la página pero sigue oculto: vale con que el dispositivo compruebe quién eres.
      else if (await deviceCheckAvailable()) await registerDevice()
      setHidden(false)
    } catch {
      setSheet('unlock')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={hidden}
        className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-semibold disabled:opacity-60 ${
          hidden ? 'bg-[#8EC5FF] text-[#0E1A2E]' : 'bg-white/[0.09] text-white hover:bg-white/[0.15]'
        }`}
      >
        <Eye off={!hidden} />
        {hidden ? 'Mostrar importes' : 'Ocultar importes'}
      </button>
      <Sheet open={sheet != null} onClose={() => setSheet(null)} title={sheet === 'setup' ? 'Modo oculto' : 'Mostrar importes'}>
        {sheet === 'setup' && (
          <div className="flex flex-col gap-4">
            <p className="text-[14px] text-[#3A3F48]">Se verán solo porcentajes e índices, sin importes ni número de títulos. Elige cómo quieres desbloquearlo en este dispositivo.</p>
            <LockSetup
              onDone={() => {
                setSheet(null)
                setHidden(true)
              }}
            />
          </div>
        )}
        {sheet === 'unlock' && (
          <Unlock
            lock={getLock()}
            onDone={() => {
              setSheet(null)
              setHidden(false)
            }}
          />
        )}
      </Sheet>
    </>
  )
}

/** Configuración: cambiar cómo se desbloquea. Solo se llega con los importes a la vista. */
export function HiddenSettingsCard() {
  const [lock, setLock] = useState<DeviceLock | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => setLock(getLock()), [])
  return (
    <Card>
      <CardTitle>Modo oculto</CardTitle>
      <p className="-mt-1 mb-3 text-[12.5px] text-[#5E636E]">
        Con «Ocultar importes», arriba, la app enseña solo porcentajes e índices. Sigue así aunque la cierres, hasta que lo desbloquees. Va por dispositivo.
      </p>
      <p className="text-[13.5px]">
        Se desbloquea con: <strong>{lock?.type === 'pin' ? 'tu código propio' : lock ? DEVICE_LABEL : 'aún sin elegir'}</strong>
      </p>
      <button type="button" onClick={() => setOpen(true)} className={`${ghostButton} mt-3`}>
        {lock ? 'Cambiar' : 'Elegir'}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Cómo se desbloquea">
        <LockSetup
          onDone={() => {
            setLock(getLock())
            setOpen(false)
          }}
        />
      </Sheet>
    </Card>
  )
}
