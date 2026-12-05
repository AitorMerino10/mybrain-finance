'use client'

import { useEffect, useState } from 'react'
import { Lightbox, WatchIcon, ghostButton } from './ui'

export function PhotoInput({
  currentUrl,
  file,
  removed,
  onFile,
  onRemove,
}: {
  currentUrl: string | null
  file: File | null
  removed: boolean
  onFile: (file: File | null) => void
  onRemove: () => void
}) {
  const [preview, setPreview] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)
  const [enhancing, setEnhancing] = useState<string | null>(null)
  const [enhanceError, setEnhanceError] = useState<string | null>(null)

  async function enhance() {
    const source = file ?? (shown ? await fetch(shown).then((r) => r.blob()).catch(() => null) : null)
    if (!source) return
    setEnhanceError(null)
    setEnhancing('Preparando…')
    try {
      const { enhanceWatchPhoto } = await import('@/lib/watches/enhance')
      onFile(await enhanceWatchPhoto(source, setEnhancing))
    } catch {
      setEnhanceError('No he podido mejorarla. Prueba con otra foto.')
    } finally {
      setEnhancing(null)
    }
  }
  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const shown = preview ?? (removed ? null : currentUrl)

  return (
    <div className="overflow-hidden rounded-lg border border-[rgba(31,36,24,0.16)] bg-[#F4F1E8]">
      {shown ? (
        <button type="button" onClick={() => setZoom(true)} aria-label="Ver foto en grande" className="block w-full bg-[#ECE8DC]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt="Foto" className="mx-auto max-h-80 w-full object-contain" />
        </button>
      ) : (
        <div className="flex h-32 items-center justify-center gap-2 bg-[#D3CDB9] text-xs text-[#6F6B57]">
          <WatchIcon />
          Sin foto
        </div>
      )}
      <Lightbox url={zoom ? shown : null} alt="Foto" onClose={() => setZoom(false)} />
      <div className="flex gap-2 p-2">
        <label className={`${ghostButton} cursor-pointer`}>
          {shown ? 'Cambiar foto' : 'Subir foto'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {shown && (
          <button type="button" className={ghostButton} onClick={enhance} disabled={!!enhancing}>
            {enhancing ? 'Mejorando…' : '✨ Mejorar'}
          </button>
        )}
        {shown && (
          <button type="button" className={ghostButton} onClick={() => { onFile(null); onRemove() }}>
            Quitar
          </button>
        )}
      </div>
      {(enhancing || enhanceError) && (
        <p className="px-3 pb-2 text-xs text-[#555B4A]">{enhancing ?? enhanceError}</p>
      )}
    </div>
  )
}
