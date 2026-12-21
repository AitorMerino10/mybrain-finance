'use client'

import { useCallback, useEffect, useState } from 'react'
import { buildWidgetScript } from '@/lib/widget-script'

type TokenInfo = { idFamily: string; createdAt: string; lastUsedAt: string | null } | null

function formatWhen(iso: string | null) {
  if (!iso) return 'nunca'
  return new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        } catch {
          window.prompt('Copia el texto:', value)
        }
      }}
      className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700"
    >
      {copied ? '✓ Copiado' : label}
    </button>
  )
}

/** Configuración → Widget del iPhone: clave de solo lectura y script de Scriptable listo para pegar. */
export default function WidgetSettings({ idFamily }: { idFamily: string }) {
  const [info, setInfo] = useState<TokenInfo>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [newToken, setNewToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [endpoint, setEndpoint] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/widget/token')
      const json = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(json.error || 'No se pudo cargar la clave')
      setInfo(json.token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la clave (¿falta ejecutar la migración?)')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setEndpoint(`${window.location.origin}/api/widget`)
    void load()
  }, [load])

  const generate = async () => {
    if (info && !window.confirm('Se creará una clave nueva y el widget con la anterior dejará de funcionar: tendrás que pegar el script otra vez. ¿Seguir?')) return
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/widget/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idFamily }),
      })
      const json = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(json.error || `No se pudo crear la clave (error ${response.status})`)
      setNewToken(json.token)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la clave')
    } finally {
      setBusy(false)
    }
  }

  const revoke = async () => {
    if (!window.confirm('El widget dejará de mostrar datos hasta que crees otra clave. ¿Borrarla?')) return
    setBusy(true)
    try {
      await fetch('/api/widget/token', { method: 'DELETE' })
      setNewToken(null)
      await load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">📱 Widget del iPhone</h2>
        <p className="text-sm text-gray-500">
          Mira en la pantalla de bloqueo (o de inicio) cuánto llevas gastado este mes frente a tu presupuesto mensual, sin abrir la app. Usa la app gratuita{' '}
          <strong>Scriptable</strong> y una clave personal de <strong>solo lectura</strong>: con ella solo se puede ver este resumen, nunca cambiar nada. Cada persona de la
          familia crea la suya y ve sus propios números.
        </p>
      </div>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="rounded-xl border border-gray-100 p-4">
        <h3 className="text-sm font-semibold text-gray-900">1. Crea tu clave y copia el script</h3>
        {loading ? (
          <p className="mt-2 text-sm text-gray-500">Cargando…</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-500">
              {info
                ? `Clave activa desde ${formatWhen(info.createdAt)} · último uso del widget: ${formatWhen(info.lastUsedAt)}. Por seguridad no se puede volver a ver: si necesitas el script otra vez, crea una clave nueva. Es la misma clave que la del widget de inversiones: si lo usas, pega también su script otra vez (Inversiones → Configuración).`
                : 'Todavía no tienes clave. Al crearla, el script ya la lleva dentro.'}
            </p>
            {newToken && (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-semibold text-emerald-900">Copia el script ahora: la clave solo se muestra esta vez</p>
                <div className="mt-2">
                  <CopyButton value={buildWidgetScript(endpoint, newToken)} label="Copiar script para Scriptable" />
                </div>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={generate}
                disabled={busy}
                className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${
                  newToken ? 'border border-gray-200 text-gray-700 hover:bg-gray-50' : 'bg-gray-900 text-white hover:bg-gray-700'
                }`}
              >
                {info ? 'Crear una clave nueva' : 'Crear clave'}
              </button>
              {info && (
                <button onClick={revoke} disabled={busy} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                  Borrar clave
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="rounded-xl border border-gray-100 p-4 text-sm text-gray-700">
        <h3 className="text-sm font-semibold text-gray-900">2. Ponlo en el iPhone (una sola vez)</h3>
        <ol className="mt-2 list-decimal space-y-2 pl-5">
          <li>
            Instala <strong>Scriptable</strong> desde la App Store (es gratis).
          </li>
          <li>
            Ábrela, pulsa <strong>+</strong>, pega el script y ponle de nombre <strong>MyBrain</strong> (toca el título arriba). Pulsa ▶︎ para probarlo: debería salir tu mes.
          </li>
          <li>
            <strong>Pantalla de bloqueo:</strong> mantén pulsada la pantalla bloqueada → <strong>Personalizar</strong> → <strong>Pantalla bloqueada</strong> → toca la zona de
            widgets → <strong>Scriptable</strong> → elige el círculo o el rectángulo. Toca el widget recién puesto y en <strong>Script</strong> elige <strong>MyBrain</strong>.
            También vale la línea de encima de la hora.
          </li>
          <li>
            <strong>Pantalla de inicio (opcional):</strong> mantén pulsado el fondo → <strong>Editar</strong> → <strong>Añadir widget</strong> → Scriptable, tamaño pequeño,
            mediano o grande, y elige el script igual.
          </li>
        </ol>
        <p className="mt-3 text-xs text-gray-500">
          iOS decide cuándo refrescar los widgets, normalmente cada 15–30 minutos. Solo cuenta tus partidas mensuales (las anuales, como Viaje o Regalos, no
          entran). La rayita de la barra marca lo que tocaría llevar gastado a día de hoy.
        </p>
      </div>
    </div>
  )
}
