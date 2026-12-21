'use client'

import { useCallback, useEffect, useState } from 'react'
import { CopyButton } from '@/components/WidgetSettings'
import { buildInvestmentsWidgetScript } from '@/lib/widget-script-inversiones'
import { Card, CardTitle, ghostButton } from './ui'

type TokenInfo = { createdAt: string; lastUsedAt: string | null } | null

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'nunca'

/**
 * Inversiones → Configuración → Widget del iPhone. Clave de solo lectura propia, independiente de la del widget de gastos.
 */
export function WidgetCard() {
  const [info, setInfo] = useState<TokenInfo>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [newToken, setNewToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [origin, setOrigin] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/widget/inversiones/token')
      const json = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(json.error || 'No se pudo cargar la clave')
      setInfo(json.token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la clave')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setOrigin(window.location.origin)
    void load()
  }, [load])

  const generate = async () => {
    if (info && !window.confirm('Se creará una clave nueva y el widget de inversiones con la anterior dejará de funcionar hasta que pegues el script otra vez. ¿Seguir?')) return
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/widget/inversiones/token', { method: 'POST' })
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
    if (!window.confirm('El widget de inversiones dejará de mostrar datos hasta que crees otra clave. ¿Borrarla?')) return
    setBusy(true)
    try {
      await fetch('/api/widget/inversiones/token', { method: 'DELETE' })
      setNewToken(null)
      await load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardTitle>Widget del iPhone</CardTitle>
      <p className="-mt-1 mb-3 text-[12.5px] text-[#5E636E]">
        Cómo va la cartera este año, este mes y esta semana, desde la pantalla de bloqueo o de inicio. <strong>Solo porcentajes, nunca euros.</strong> Usa la app
        gratuita Scriptable y una clave de solo lectura, independiente de la del widget de gastos.
      </p>

      {error && <p className="mb-3 rounded-xl bg-[rgba(196,85,63,0.10)] p-3 text-[13px] text-[#A3442F]">{error}</p>}

      {loading ? (
        <p className="text-[13px] text-[#5E636E]">Cargando…</p>
      ) : (
        <>
          <p className="text-[13px] text-[#5E636E]">
            {info
              ? `Clave activa desde ${when(info.createdAt)} · último uso: ${when(info.lastUsedAt)}. Por seguridad no se puede volver a ver: para copiar el script, crea una clave nueva.`
              : 'Todavía no tienes clave. Al crearla, el script ya la lleva dentro.'}
          </p>
          {newToken && (
            <div className="mt-3 rounded-xl border border-[rgba(31,157,107,0.25)] bg-[rgba(144,235,214,0.25)] p-3">
              <p className="text-[12px] font-semibold text-[#0F5546]">Copia el script ahora: la clave solo se muestra esta vez</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <CopyButton value={buildInvestmentsWidgetScript(`${origin}/api/widget/inversiones`, newToken)} label="Copiar script de inversiones" />
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={generate} disabled={busy} className={ghostButton}>
              {info ? 'Crear una clave nueva' : 'Crear clave'}
            </button>
            {info && (
              <button onClick={revoke} disabled={busy} className={ghostButton}>
                Borrar clave
              </button>
            )}
          </div>
        </>
      )}

      <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[13px] text-[#3A3F48]">
        <li>Instala Scriptable (gratis) y pega el script en uno nuevo llamado <strong>MyBrain Inversiones</strong>. Pulsa ▶︎ para probarlo.</li>
        <li>Añade el widget de Scriptable en la pantalla de bloqueo o de inicio, tócalo y en Script elige MyBrain Inversiones.</li>
        <li>
          Pequeño y bloqueo: año, mes y semana. Mediano: además, cada tipo de inversión (sin no cotizadas). Grande: además, lo que más sube y baja en la semana. El
          círculo enseña el año: escribe <strong>mes</strong> o <strong>semana</strong> en Parameter para cambiarlo.
        </li>
        <li>
          Al principio del script hay dos ajustes que puedes cambiar en Scriptable sin crear otra clave: <strong>COLOR</strong> (&quot;negro&quot;, &quot;gris&quot; o
          &quot;azul&quot;) y <strong>ABRIR</strong> (&quot;navegador&quot;, o &quot;app&quot;, que intenta abrir MyBrain añadida a la pantalla de inicio pero no funciona en todos los iPhone).
        </li>
      </ol>
    </Card>
  )
}
