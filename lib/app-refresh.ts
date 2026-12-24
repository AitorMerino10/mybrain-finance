/** Marca que la app se está recargando a propósito: al volver no se enseña la presentación, que dura más que la recarga. */
const REFRESH_FLAG = 'mybrain:refreshing'

/** Va en el HTML, antes de pintar: si venimos de refrescar, la presentación no llega a verse (ver globals.css). */
export const skipSplashScript = `try{if(sessionStorage.getItem('${REFRESH_FLAG}')){sessionStorage.removeItem('${REFRESH_FLAG}');document.documentElement.dataset.skipSplash='true'}}catch(e){}`

/** Sin conexión no se recarga: en la app instalada quedaría una página de error sin forma de volver. */
async function canReachServer(): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6000)
  try {
    return (await fetch('/sw.js', { method: 'HEAD', cache: 'no-store', signal: controller.signal })).ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** Recarga la página entera: datos al día y, si se ha publicado, la versión nueva. Devuelve false si no hay conexión. */
export async function refreshApp(): Promise<boolean> {
  if (!(await canReachServer())) return false
  try {
    sessionStorage.setItem(REFRESH_FLAG, '1')
  } catch {
    // sin almacenamiento: solo se ve la presentación
  }
  window.location.reload()
  return true
}
