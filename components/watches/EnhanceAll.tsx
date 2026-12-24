'use client'

import { useState } from 'react'
import { useSectionRefresh } from '@/components/mybrain/useSectionData'
import type { WatchData } from '@/lib/watches/types'
import { ENHANCED_SUFFIX } from '@/lib/watches/enhance'
import { replaceModelPhoto, uploadWatchPhoto } from '@/lib/watches/mutations'
import { ghostButton } from './ui'

/** Pasa por "Mejorar foto" todas las fotos de modelos que aún no lo estén. */
export function EnhanceAll({ data, userId }: { data: WatchData; userId: string }) {
  const section = useSectionRefresh()
  const pending = data.models.filter((m) => m.photoPath && m.photoUrl && !m.photoPath.endsWith(ENHANCED_SUFFIX))
  const [status, setStatus] = useState<string | null>(null)
  const [running, setRunning] = useState(false)

  if (pending.length === 0 && !status) return null

  async function run() {
    setRunning(true)
    const { enhanceWatchPhoto } = await import('@/lib/watches/enhance')
    let done = 0
    let failed = 0
    for (const m of pending) {
      const label = `${done + failed + 1}/${pending.length} · ${m.name}`
      try {
        setStatus(`${label}: preparando…`)
        const blob = await fetch(m.photoUrl as string).then((r) => r.blob())
        const file = await enhanceWatchPhoto(blob, (msg) => setStatus(`${label}: ${msg}`))
        const path = await uploadWatchPhoto(userId, file)
        await replaceModelPhoto(m.id, m.photoPath, path)
        done++
      } catch {
        failed++
      }
    }
    setStatus(`Listo: ${done} fotos mejoradas${failed ? `, ${failed} no se han podido` : ''}.`)
    setRunning(false)
    section.refresh()
  }

  return (
    <div className="flex flex-col items-center gap-2 pt-2 text-center">
      {pending.length > 0 && (
        <button type="button" className={ghostButton} onClick={run} disabled={running}>
          {running ? 'Mejorando fotos…' : `✨ Mejorar todas las fotos (${pending.length})`}
        </button>
      )}
      {status && <p className="text-xs text-[#56645A]">{status}</p>}
      {!status && <p className="text-xs text-[#56645A]">Quita el fondo y centra cada reloj. La primera vez tarda un poco más.</p>}
    </div>
  )
}
