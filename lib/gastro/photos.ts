import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { GASTRO_PHOTO_BUCKET } from './constants'

/** Direcciones temporales de las fotos, por ruta. */
export async function photoUrls(client: SupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  if (paths.length === 0) return urls
  const { data } = await client.storage.from(GASTRO_PHOTO_BUCKET).createSignedUrls(paths, 60 * 60 * 6)
  data?.forEach((entry) => {
    if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl)
  })
  return urls
}

export async function uploadPhoto(path: string, body: Blob) {
  const { error } = await supabase.storage.from(GASTRO_PHOTO_BUCKET).upload(path, body, { contentType: body.type || 'image/jpeg', upsert: false })
  if (error) throw new Error('No se ha podido subir la foto. Prueba otra vez.')
}

export async function removePhotos(paths: string[]) {
  if (paths.length === 0) return
  const { error } = await supabase.storage.from(GASTRO_PHOTO_BUCKET).remove(paths)
  if (error) throw new Error('No se ha podido borrar la foto. Prueba otra vez.')
}

/** Lado largo de 1600 px y JPEG, para que cargue rápido. Si el navegador no sabe leerla, se sube tal cual. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')
    if (!context) return file
    // Las transparencias, en blanco (en JPEG saldrían negras)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))) ?? file
  } catch {
    return file
  }
}
