/**
 * Cómo se quita el modo oculto en este dispositivo. Dos maneras:
 * - device: Face ID, Touch ID o el código/contraseña del propio dispositivo (llave de acceso, WebAuthn).
 *   El navegador nunca nos da la cara, la huella ni el código: solo dice si la comprobación ha ido bien.
 * - pin: un código propio de la app. Se guarda cifrado (PBKDF2) y solo en este dispositivo.
 * Protege lo que se ve en la pantalla; el acceso a los datos lo siguen controlando la sesión y Supabase.
 */
export type DeviceLock = { type: 'device'; credentialId: string } | { type: 'pin'; salt: string; hash: string }

const KEY = 'mybrain-inv-lock'
const TRIES_KEY = 'mybrain-inv-lock-tries'
const MAX_TRIES = 5
const WAIT_MS = 60_000
export const PIN_RE = /^\d{4,8}$/

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...Array.from(b instanceof Uint8Array ? b : new Uint8Array(b))))
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))

export function getLock(): DeviceLock | null {
  try {
    const lock = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return lock?.type === 'device' || lock?.type === 'pin' ? lock : null
  } catch {
    return null
  }
}

function saveLock(lock: DeviceLock) {
  localStorage.setItem(KEY, JSON.stringify(lock))
  localStorage.removeItem(TRIES_KEY)
}

export async function deviceCheckAvailable() {
  try {
    return Boolean(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()))
  } catch {
    return false
  }
}

// Bit UV de authenticatorData: el dispositivo ha comprobado a la persona (cara, huella o código), no solo que está delante.
const userVerified = (authData: ArrayBuffer) => (new Uint8Array(authData)[32] & 0x04) !== 0

function deviceName() {
  const ua = navigator.userAgent
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua)) return 'iPad'
  if (/Android/.test(ua)) return 'Android'
  if (/Mac/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows'
  return 'este dispositivo'
}

/** Crea la llave de este dispositivo. También pide cara, huella o código, así que crearla ya demuestra quién es. */
export async function registerDevice() {
  const name = `mybrain · Inversiones (${deviceName()})`
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: random(32),
      rp: { name: 'mybrain' },
      user: { id: random(16), name, displayName: name },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      attestation: 'none',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Sin llave')
  const response = cred.response as AuthenticatorAttestationResponse
  if (response.getAuthenticatorData && !userVerified(response.getAuthenticatorData())) throw new Error('Sin verificar')
  saveLock({ type: 'device', credentialId: toB64(cred.rawId) })
}

export async function checkDevice(lock: Extract<DeviceLock, { type: 'device' }>) {
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      allowCredentials: [{ type: 'public-key', id: fromB64(lock.credentialId), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!cred || !userVerified((cred.response as AuthenticatorAssertionResponse).authenticatorData)) throw new Error('Sin verificar')
}

async function hashPin(pin: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return toB64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 310_000 }, key, 256))
}

export async function registerPin(pin: string) {
  const salt = random(16)
  saveLock({ type: 'pin', salt: toB64(salt), hash: await hashPin(pin, salt) })
}

/** null si el código es correcto; si no, el mensaje que hay que enseñar. */
export async function checkPin(lock: Extract<DeviceLock, { type: 'pin' }>, pin: string): Promise<string | null> {
  let tries = { n: 0, until: 0 }
  try {
    tries = JSON.parse(localStorage.getItem(TRIES_KEY) ?? 'null') ?? tries
  } catch {
    // contador estropeado: se empieza de cero
  }
  const wait = tries.until - Date.now()
  if (wait > 0) return `Demasiados intentos. Espera ${Math.ceil(wait / 1000)} segundos.`
  if ((await hashPin(pin, fromB64(lock.salt))) === lock.hash) {
    localStorage.removeItem(TRIES_KEY)
    return null
  }
  const n = tries.n + 1
  const blocked = n >= MAX_TRIES
  localStorage.setItem(TRIES_KEY, JSON.stringify(blocked ? { n: 0, until: Date.now() + WAIT_MS } : { n, until: 0 }))
  return blocked ? 'Demasiados intentos. Espera un minuto.' : 'Ese código no es.'
}
