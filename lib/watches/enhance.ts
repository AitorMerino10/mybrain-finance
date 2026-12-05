'use client'

/**
 * "Mejorar foto": quita el fondo (en el propio dispositivo, sin servicios externos),
 * recorta lo que sobra y deja el reloj centrado en un lienzo cuadrado con un poco de aire.
 * La primera vez descarga el modelo (~80 MB) y queda en caché del navegador.
 */
export async function enhanceWatchPhoto(input: Blob, onProgress?: (msg: string) => void): Promise<File> {
  onProgress?.('Preparando…')
  const { removeBackground } = await loadRemover()
  let firstDownload = false
  const cutout = await removeBackground(input, {
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (key: string, current: number, total: number) => {
      if (key.startsWith('fetch') && total > 0) {
        firstDownload = true
        onProgress?.(`Descargando el modelo la primera vez… ${Math.round((current / total) * 100)}%`)
      }
    },
  })
  onProgress?.(firstDownload ? 'Quitando el fondo…' : 'Quitando el fondo…')
  const framed = await frameOnSquare(cutout)
  return new File([framed], `reloj-${Date.now()}.png`, { type: 'image/png' })
}

type RemoveBackground = (
  image: Blob,
  config?: {
    model?: 'isnet' | 'isnet_fp16' | 'isnet_quint8'
    output?: { format?: string; quality?: number }
    progress?: (key: string, current: number, total: number) => void
  },
) => Promise<Blob>

// Se carga desde CDN al pulsar el botón: así no entra en el paquete de la app (y no rompe el build).
const REMOVER_URL = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm'
let remover: Promise<{ removeBackground: RemoveBackground }> | null = null
function loadRemover() {
  remover ??= import(/* webpackIgnore: true */ REMOVER_URL) as Promise<{ removeBackground: RemoveBackground }>
  return remover
}

/** Recorta a lo que no es transparente y lo centra en un cuadrado con margen. */
async function frameOnSquare(png: Blob, maxSide = 1200, margin = 0.08): Promise<Blob> {
  const bitmap = await createImageBitmap(png)
  const src = document.createElement('canvas')
  src.width = bitmap.width
  src.height = bitmap.height
  const sctx = src.getContext('2d', { willReadFrequently: true })
  if (!sctx) return png
  sctx.drawImage(bitmap, 0, 0)
  const { data, width, height } = sctx.getImageData(0, 0, src.width, src.height)

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return png // no ha encontrado nada: se deja igual

  const w = maxX - minX + 1
  const h = maxY - minY + 1
  const side = Math.ceil(Math.max(w, h) * (1 + margin * 2))
  const scale = Math.min(1, maxSide / side)
  const out = document.createElement('canvas')
  out.width = out.height = Math.round(side * scale)
  const octx = out.getContext('2d')
  if (!octx) return png
  octx.imageSmoothingQuality = 'high'
  const dw = w * scale
  const dh = h * scale
  octx.drawImage(src, minX, minY, w, h, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh)
  return await new Promise<Blob>((resolve) => out.toBlob((b) => resolve(b ?? png), 'image/png'))
}

export const ENHANCED_SUFFIX = '-mejorada.png'
