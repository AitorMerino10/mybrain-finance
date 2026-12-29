'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { buildWidgetScript } from '@/lib/widget-script'
import { AddDialogVisual, ChromeMenuVisual, HomeScreenVisual, SafariMenuVisual, SafariToolbarVisual, ShareSheetVisual } from './InstallVisuals'
import { Footer, OnPhoneNote, type StepProps } from './guide-ui'

function Steps({ items }: { items: Array<{ text: ReactNode; action?: ReactNode }> }) {
  return (
    <ol className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{index + 1}</span>
          <div className="min-w-0 flex-1 pt-0.5 text-gray-800">
            {item.text}
            {item.action && <div className="mt-2.5 flex flex-wrap gap-2">{item.action}</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}

const actionClass = 'inline-flex min-h-[44px] items-center rounded-xl border border-[#0d9488] bg-white px-4 text-sm font-semibold text-[#0d9488] disabled:opacity-50'

function CopyAction({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className={actionClass}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          window.prompt('Copia el texto:', value)
        }
      }}
    >
      {copied ? '✓ Copiado' : label}
    </button>
  )
}

/** Clave del widget o del atajo. Si ya existe una no se crea otra: la anterior dejaría de funcionar. */
function useKey(url: string, idFamily: string) {
  const [exists, setExists] = useState<boolean | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const json = (await response.json()) as { token: unknown }
        if (alive) setExists(Boolean(json.token))
      })
      .catch(() => alive && setError('No se ha podido comprobar tu clave. Prueba más tarde desde Configuración.'))
    return () => {
      alive = false
    }
  }, [url])

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idFamily }) })
      const json = (await response.json().catch(() => ({}))) as { token?: string }
      if (!response.ok || !json.token) throw new Error()
      setToken(json.token)
    } catch {
      setError('No se pudo crear. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }
  return { exists, token, busy, error, create }
}

/* ---------- Instalar ---------- */

/** Desde iOS 26 Safari guarda Compartir en el menú «···». Su versión va en «Version/26.0» */
const newSafari = () => Number(navigator.userAgent.match(/Version\/(\d+)/)?.[1] ?? 26) >= 26

export function InstallStep({ android, onConfirm, onSkip, footer }: StepProps) {
  // Solo se dibuja en el navegador: el paso aparece cuando ya se han leído los datos
  const [modern, setModern] = useState(newSafari)
  const steps = android
    ? [
        { text: <>En Chrome, toca <strong>⋮</strong> y elige <strong>Instalar aplicación</strong></>, action: <ChromeMenuVisual /> },
        { text: <>Ábrela desde el icono nuevo</>, action: <HomeScreenVisual /> },
      ]
    : [
        modern
          ? { text: <>En Safari, toca <strong>···</strong> y después <strong>Compartir</strong></>, action: <SafariMenuVisual /> }
          : { text: <>En Safari, toca <strong>Compartir</strong></>, action: <SafariToolbarVisual /> },
        { text: <>Baja y elige <strong>Añadir a pantalla de inicio</strong></>, action: <ShareSheetVisual /> },
        { text: <>Deja activado <strong>Abrir como app web</strong> y toca <strong>Añadir</strong></>, action: <AddDialogVisual /> },
        { text: <>Ábrela desde el icono nuevo</>, action: <HomeScreenVisual /> },
      ]
  return (
    <>
      <OnPhoneNote />
      <ol className="space-y-7 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:gap-y-10 lg:space-y-0">
        {steps.map((step, index) => (
          <li key={index}>
            <p className="mb-3 flex items-start gap-3 text-gray-900">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{index + 1}</span>
              <span className="pt-0.5">{step.text}</span>
            </p>
            {step.action}
            {index === 0 && !android && (
              <button type="button" onClick={() => setModern(!modern)} className="mx-auto mt-1 block min-h-[44px] text-sm font-medium text-[#0d9488]">
                Mi Safari no se ve así
              </button>
            )}
          </li>
        ))}
      </ol>
      {footer ?? <Footer label="Ya la tengo" onClick={onConfirm} onSkip={onSkip} />}
    </>
  )
}

/* ---------- Widget ---------- */

export function WidgetStep({ idFamily, onConfirm, onSkip, footer }: StepProps) {
  const key = useKey('/api/widget/token', idFamily)
  return (
    <>
      <OnPhoneNote />
      <Steps
        items={[
          {
            text: 'Descarga Scriptable, es gratis',
            action: (
              <a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noreferrer" className={actionClass}>
                Abrir App Store
              </a>
            ),
          },
          {
            text: key.exists && !key.token ? 'Ya creaste tu script. Por seguridad no se vuelve a mostrar: si lo necesitas otra vez, crea uno nuevo' : 'Copia tu script',
            action: key.token ? (
              <CopyAction value={buildWidgetScript(`${window.location.origin}/api/widget`, key.token)} label="Copiar script" />
            ) : key.exists === false ? (
              <button type="button" onClick={key.create} disabled={key.busy} className={actionClass}>
                {key.busy ? 'Creando…' : 'Crear script'}
              </button>
            ) : key.exists ? (
              <Link href={`/settings?family=${idFamily}&section=widget`} className={actionClass}>
                Ir a crear otro
              </Link>
            ) : undefined,
          },
          { text: <>En Scriptable, toca <strong>+</strong>, pégalo y llámalo <strong>MyBrain</strong></> },
          { text: <>Mantén pulsada tu pantalla de inicio, añade el widget de <strong>Scriptable</strong> y elige <strong>MyBrain</strong></> },
        ]}
      />
      {footer && key.error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {key.error}
        </p>
      )}
      {footer ?? <Footer label="Ya lo tengo" onClick={onConfirm} error={key.error} onSkip={onSkip} />}
    </>
  )
}

/* ---------- Atajo ---------- */

const FIELDS: Array<[string, string]> = [
  ['amount', 'Importe'],
  ['merchant', 'Comercio'],
  ['card', 'Tarjeta o pase'],
  ['date', 'Fecha'],
]

export function ShortcutStep({ idFamily, onConfirm, onSkip, footer }: StepProps) {
  const key = useKey('/api/pending/token', idFamily)
  const endpoint = typeof window === 'undefined' ? '' : `${window.location.origin}/api/pending`
  return (
    <>
      <OnPhoneNote />
      <Steps
        items={[
          { text: <>En la app <strong>Atajos</strong>: Automatización, <strong>+</strong>, <strong>Transacción</strong></> },
          { text: <>Marca tus tarjetas y <strong>Ejecutar inmediatamente</strong></> },
          {
            text: <>Crea un atajo con <strong>Obtener contenido de URL</strong> y pega la dirección</>,
            action: <CopyAction value={endpoint} label="Copiar dirección" />,
          },
          {
            text:
              key.exists && !key.token ? (
                'Ya creaste tu clave. Por seguridad no se vuelve a mostrar: si la necesitas otra vez, crea una nueva'
              ) : (
                <>En <strong>Mostrar más</strong>: método <strong>POST</strong> y un encabezado <strong>Authorization</strong> con tu clave</>
              ),
            action: key.token ? (
              <CopyAction value={`Bearer ${key.token}`} label="Copiar clave" />
            ) : key.exists === false ? (
              <button type="button" onClick={key.create} disabled={key.busy} className={actionClass}>
                {key.busy ? 'Creando…' : 'Crear clave'}
              </button>
            ) : key.exists ? (
              <Link href={`/settings?family=${idFamily}&section=pagos`} className={actionClass}>
                Ir a crear otra
              </Link>
            ) : undefined,
          },
          {
            text: (
              <>
                En el cuerpo <strong>JSON</strong>, añade estos textos desde <strong>Entrada del atajo</strong>:
                <span className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  {FIELDS.map(([field, name]) => (
                    <span key={field} className="contents">
                      <code>{field}</code>
                      <span>{name}</span>
                    </span>
                  ))}
                </span>
              </>
            ),
          },
        ]}
      />
      {footer && key.error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {key.error}
        </p>
      )}
      {footer ?? <Footer label="Ya lo tengo" onClick={onConfirm} error={key.error} onSkip={onSkip} />}
    </>
  )
}
