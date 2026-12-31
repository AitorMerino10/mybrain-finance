'use client'

import { useEffect, useState } from 'react'
import type { GastroPhoto } from '@/lib/gastro/types'
import { Icon } from './ui'

/** Fotos de una ficha o entrada: las guardadas (menos las quitadas) y las nuevas, que se suben al guardar. */
export function PhotoField({
  saved,
  removed,
  files,
  onRemoved,
  onFiles,
}: {
  saved: GastroPhoto[]
  removed: string[]
  files: File[]
  onRemoved: (ids: string[]) => void
  onFiles: (files: File[]) => void
}) {
  const [previews, setPreviews] = useState<string[]>([])
  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [files])

  const shown = [
    ...saved.filter((photo) => !removed.includes(photo.id)).map((photo) => ({ key: photo.id, url: photo.url, remove: () => onRemoved([...removed, photo.id]) })),
    ...files.map((file, index) => ({ key: `${file.name}-${index}`, url: previews[index] ?? null, remove: () => onFiles(files.filter((_, i) => i !== index)) })),
  ]

  return (
    <div className="flex flex-wrap gap-2.5">
      {shown.map((photo) => (
        <div key={photo.key} className="relative h-24 w-24 overflow-hidden rounded-lg bg-[#EFE5D0]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo.url && <img src={photo.url} alt="Foto" className="h-full w-full object-cover" />}
          <button type="button" onClick={photo.remove} aria-label="Quitar foto" className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgba(43,27,23,0.8)] text-white">
              <Icon name="close" className="h-4 w-4" />
            </span>
          </button>
        </div>
      ))}
      <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#B9A88D] bg-white text-[14px] font-medium focus-within:ring-2 focus-within:ring-[#5C6630]">
        <Icon name="camera" className="h-6 w-6 text-[#5C6630]" />
        Añadir
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(event) => {
            onFiles([...files, ...Array.from(event.target.files ?? [])])
            event.target.value = ''
          }}
        />
      </label>
    </div>
  )
}
