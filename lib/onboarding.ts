import type { Database } from '@/types/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Guía de primeros pasos (/guia). Todo se hace dentro de la propia guía. Los pasos de datos se comprueban en la
 * base de datos y el resto (analítica, instalar, widget, atajo) se detecta o lo confirma la persona.
 */

export type GuideStepId = 'verticales' | 'presupuesto' | 'tag' | 'gasto' | 'analitica' | 'instalar' | 'widget' | 'atajo'

export type GuideStepInfo = {
  id: GuideStepId
  emoji: string
  title: string
  /** Una sola frase; lo que haga falta explicar va en el paso */
  text: string
  /** No existe en Android */
  iphoneOnly?: boolean
}

export const GUIDE_STEPS: GuideStepInfo[] = [
  { id: 'verticales', emoji: '🗂️', title: '¿En qué gastas?', text: 'Elige tus verticales y lo que va dentro.' },
  { id: 'presupuesto', emoji: '📖', title: 'Tu presupuesto', text: 'Reparte lo que ingresas. A ojo vale.' },
  { id: 'tag', emoji: '🏷️', title: 'Crea una tag', text: 'Junta gastos de algo concreto, como un viaje. Es opcional.' },
  { id: 'gasto', emoji: '🧾', title: 'Apunta tu primer gasto', text: 'Algo que hayas pagado hoy.' },
  { id: 'analitica', emoji: '📊', title: 'Mira en qué se va', text: 'Así se verá cuando lleves unos meses.' },
  { id: 'instalar', emoji: '📲', title: 'Ponla en tu móvil', text: 'Sin pasar por la tienda de apps.' },
  { id: 'widget', emoji: '📱', title: 'Pon el widget', text: 'Tu mes, sin abrir la app.', iphoneOnly: true },
  { id: 'atajo', emoji: '⚡', title: 'Que se apunte solo', text: 'Pagas con Apple Pay y el gasto te llega aquí.', iphoneOnly: true },
]

export const remainingText = (count: number): string => `${count === 1 ? 'Te queda 1 paso' : `Te quedan ${count} pasos`} para dejarlo todo listo`

// ==================== LO QUE YA HA HECHO ====================

export type GuideFacts = {
  verticales: boolean
  presupuesto: boolean
  tag: boolean
  gasto: boolean
  widget: boolean
  atajo: boolean
}

type Client = SupabaseClient<Database>

/** La clave ya se ha usado: el widget o el atajo funcionan. Si no se puede saber, no se da por hecho. */
async function tokenUsed(url: string): Promise<boolean> {
  try {
    const response = await fetch(url)
    if (!response.ok) return false
    const json = (await response.json()) as { token?: { lastUsedAt?: string | null } | null }
    return Boolean(json.token?.lastUsedAt)
  } catch {
    return false
  }
}

export async function loadGuideFacts(supabase: Client, idFamily: string, idUser: string, known: GuideStepId[]): Promise<GuideFacts> {
  const [verticals, budget, tag, complete, widget, atajo] = await Promise.all([
    supabase
      .from('pml_dim_category')
      .select('id_category, pml_dim_subcategory!inner(id_subcategory)')
      .eq('id_family', idFamily)
      .eq('is_expense', true)
      .limit(1),
    supabase
      .from('pml_cfg_user_budget')
      .select('id_user_budget')
      .eq('id_family', idFamily)
      .eq('id_user', idUser)
      .eq('is_active', true)
      .gt('ft_budget_amount', 0)
      .limit(1),
    supabase.from('pml_dim_tag').select('id_tag').eq('id_family', idFamily).limit(1),
    supabase
      .from('gnp_fct_transactions')
      .select('id_transaction, pml_dim_category!inner(is_expense)')
      .eq('id_family', idFamily)
      .eq('pml_dim_category.is_expense', true)
      .limit(1),
    known.includes('widget') ? true : tokenUsed('/api/widget/token'),
    known.includes('atajo') ? true : tokenUsed('/api/pending/token'),
  ])
  for (const result of [verticals, budget, tag, complete]) if (result.error) throw result.error
  const any = (result: { data: unknown[] | null }) => (result.data?.length ?? 0) > 0
  return {
    verticales: any(verticals),
    presupuesto: any(budget),
    tag: any(tag),
    gasto: any(complete),
    widget,
    atajo,
  }
}

// ==================== PROGRESO GUARDADO ====================

export type GuideProgress = {
  /** Pasos confirmados que no se pueden comprobar en la base de datos */
  done: GuideStepId[]
  /** Pasos que la persona no quiere hacer */
  skipped: GuideStepId[]
  /** Ocultó el aviso de Inicio */
  dismissed: boolean
  /** La terminó: no se le vuelve a avisar */
  finished: boolean
  /** Último cambio, para quedarse con el más reciente entre dispositivos */
  at: number
}

const EMPTY: GuideProgress = { done: [], skipped: [], dismissed: false, finished: false, at: 0 }
const LEGACY_KEY = 'mybrain-onboarding-v1'
const META_KEY = 'mybrain_guide'
const storageKey = (idUser: string) => `mybrain-guide:${idUser}`

const stepIds = (value: unknown): GuideStepId[] =>
  Array.isArray(value) ? GUIDE_STEPS.map((step) => step.id).filter((id) => value.includes(id)) : []

function parseProgress(value: unknown): GuideProgress | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  return {
    done: stepIds(raw.done),
    skipped: stepIds(raw.skipped),
    dismissed: raw.dismissed === true,
    finished: raw.finished === true,
    at: typeof raw.at === 'number' ? raw.at : 0,
  }
}

export function readGuideProgress(idUser: string): GuideProgress {
  if (typeof window === 'undefined') return EMPTY
  for (const key of [storageKey(idUser), LEGACY_KEY]) {
    try {
      const progress = parseProgress(JSON.parse(window.localStorage.getItem(key) ?? 'null'))
      if (progress) return progress
    } catch {
      // Dañado o sin almacenamiento: se prueba el siguiente
    }
  }
  return EMPTY
}

function storeLocal(idUser: string, progress: GuideProgress): void {
  try {
    window.localStorage.setItem(storageKey(idUser), JSON.stringify(progress))
  } catch {
    // Sin almacenamiento: queda guardado en la cuenta
  }
}

let pendingWrite: Promise<void> = Promise.resolve()

/**
 * Se llama a la API en vez de usar `auth.updateUser`, que reescribe las cookies de la sesión. Son varias, y si justo
 * entonces se cambia de pantalla, el servidor recibe unas nuevas y otras viejas y la página falla.
 */
async function saveToAccount(supabase: Client, progress: GuideProgress): Promise<void> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) return
  const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    // Que llegue aunque se cambie de página
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
      Authorization: `Bearer ${data.session.access_token}`,
    },
    body: JSON.stringify({ data: { [META_KEY]: progress } }),
  })
  if (!response.ok) throw new Error(`Error ${response.status}`)
}

/** Guarda el progreso en el dispositivo y en la cuenta: en iPhone, Safari y la app instalada no comparten datos. */
export function writeGuideProgress(supabase: Client, idUser: string, patch: Partial<GuideProgress>): GuideProgress {
  const next = { ...readGuideProgress(idUser), ...patch, at: Date.now() }
  storeLocal(idUser, next)
  // De uno en uno, para que el último cambio sea el que queda
  pendingWrite = pendingWrite
    .then(() => saveToAccount(supabase, next))
    .catch((error) => console.warn('El progreso de la guía solo se ha guardado en este dispositivo:', error))
  return next
}

/** Trae el progreso de la cuenta si es más reciente que el de este dispositivo. */
export async function syncGuideProgress(supabase: Client, idUser: string): Promise<GuideProgress> {
  const local = readGuideProgress(idUser)
  try {
    const { data } = await supabase.auth.getUser()
    const remote = parseProgress(data.user?.user_metadata?.[META_KEY])
    if (!remote || remote.at <= local.at) return local
    storeLocal(idUser, remote)
    return remote
  } catch {
    return local
  }
}
