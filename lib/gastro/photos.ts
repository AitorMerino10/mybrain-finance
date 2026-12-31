// VERSIÓN DE PRUEBA: las fotos se guardan solo en este navegador (IndexedDB), nunca se suben.
import type { SupabaseClient } from '@supabase/supabase-js'

const STORE = 'fotos'

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('mybrain-prueba', 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE)
    opening.onerror = () => reject(new Error('No se ha podido guardar la foto en este navegador.'))
    opening.onsuccess = () => {
      const request = action(opening.result.transaction(STORE, mode).objectStore(STORE))
      request.onsuccess = () => {
        resolve(request.result)
        opening.result.close()
      }
      request.onerror = () => reject(new Error('No se ha podido guardar la foto en este navegador.'))
    }
  })
}

const cache = new Map<string, string>()

export async function photoUrls(_client: SupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  if (typeof window === 'undefined') return urls
  for (const path of paths) {
    if (!cache.has(path)) {
      const saved = await run('readonly', (store) => store.get(path)).catch(() => null)
      if (saved) cache.set(path, URL.createObjectURL(new Blob([saved.data], { type: saved.type })))
    }
    const url = cache.get(path)
    if (url) urls.set(path, url)
  }
  return urls
}

export async function uploadPhoto(path: string, body: Blob) {
  const data = await body.arrayBuffer()
  await run('readwrite', (store) => store.put({ data, type: body.type }, path))
}

export async function removePhotos(paths: string[]) {
  for (const path of paths) await run('readwrite', (store) => store.delete(path))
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
