import type { Database } from '@/types/supabase'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Guía de primeros pasos. Cada paso se completa haciendo la cosa de verdad: los de datos se comprueban en la
 * base de datos y el resto (instalar, widget, atajo) se detecta o lo confirma la persona.
 */

export type GuideStepId = 'verticales' | 'presupuesto' | 'tag' | 'gasto' | 'analitica' | 'instalar' | 'widget' | 'atajo'

export type GuideStepInfo = {
  id: GuideStepId
  emoji: string
  title: string
  /** Lo que se dice al completarlo */
  doneText: string
  /** Dónde se hace. Sin ruta, se hace en la propia guía o en el móvil */
  path?: string
  /** Qué hacer una vez en esa pantalla */
  hint?: string
  /** No existe en Android */
  iphoneOnly?: boolean
}

export const GUIDE_STEPS: GuideStepInfo[] = [
  {
    id: 'verticales',
    emoji: '🗂️',
    title: 'Crea tus verticales y subverticales',
    doneText: 'Ya tienes verticales',
    path: '/settings?section=verticales',
    hint: 'Acepta las sugeridas que te sirvan o crea la tuya con «+ Nueva vertical». Tiene que llevar al menos una subvertical.',
  },
  {
    id: 'presupuesto',
    emoji: '📖',
    title: 'Define un presupuesto',
    doneText: 'Ya tienes presupuesto',
    path: '/budgets/calculator',
    hint: 'Acepta las partidas sugeridas, pon cuánto quieres gastar en cada una y guarda en el último paso.',
  },
  { id: 'tag', emoji: '🏷️', title: 'Crea una tag', doneText: 'Ya tienes una tag' },
  {
    id: 'gasto',
    emoji: '🧾',
    title: 'Apunta un gasto con vertical, tag y partida',
    doneText: 'Has apuntado un gasto completo',
    path: '/?action=new-transaction',
    hint: 'Pon el importe, elige vertical y subvertical, comprueba la partida, elige tu tag más abajo y guarda.',
  },
  {
    id: 'analitica',
    emoji: '📊',
    title: 'Mira tu analítica',
    doneText: 'Ya conoces la analítica',
    path: '/analytics',
    hint: 'Aquí ves en qué se va el dinero. Busca el gasto que acabas de apuntar y prueba a filtrar por tu tag.',
  },
  { id: 'instalar', emoji: '📲', title: 'Descarga la app en el móvil', doneText: 'Ya tienes la app instalada' },
  {
    id: 'widget',
    emoji: '📱',
    title: 'Pon el widget',
    doneText: 'Ya tienes el widget',
    path: '/settings?section=widget',
    hint: 'Crea la clave, copia el script y pégalo en Scriptable. El paso se completa solo cuando el widget cargue tu mes.',
    iphoneOnly: true,
  },
  {
    id: 'atajo',
    emoji: '⚡',
    title: 'Haz el atajo de pagos',
    doneText: 'Ya tienes el atajo',
    path: '/settings?section=pagos',
    hint: 'Crea la clave y monta el atajo con los datos de abajo. El paso se completa solo cuando llegue tu primer pago.',
    iphoneOnly: true,
  },
]

export const guideStep = (id: GuideStepId): GuideStepInfo => GUIDE_STEPS.find((step) => step.id === id)!

export const guideHref = (path: string, idFamily: string): string => `${path}${path.includes('?') ? '&' : '?'}family=${idFamily}`

export const remainingText = (count: number): string => (count === 1 ? 'Te queda 1 paso' : `Te quedan ${count} pasos`)

// ==================== AVISO DE CAMBIOS ====================

export const GUIDE_EVENT = 'mybrain:guide-check'

/** Se llama al guardar algo que puede completar un paso: la guía, si está en pantalla, lo vuelve a comprobar. */
export function notifyGuide(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(GUIDE_EVENT))
}

// ==================== LO QUE YA HA HECHO ====================

export type GuideFacts = {
  verticales: boolean
  presupuesto: boolean
  tag: boolean
  gasto: boolean
  widget: boolean
  atajo: boolean
  /** Tiene algún gasto, aunque le falte vertical, tag o partida */
  anyExpense: boolean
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
  const [verticals, budget, tag, complete, expense, widget, atajo] = await Promise.all([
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
      .from('pml_rel_transaction_tag')
      .select('id_tag, gnp_fct_transactions!inner(id_transaction)')
      .eq('gnp_fct_transactions.id_family', idFamily)
      .not('gnp_fct_transactions.id_category', 'is', null)
      .not('gnp_fct_transactions.id_budget_type', 'is', null)
      .limit(1),
    supabase.from('gnp_fct_transactions').select('id_transaction, pml_dim_transaction_type!inner(ds_type)').eq('id_family', idFamily).eq('pml_dim_transaction_type.ds_type', 'Expense').limit(1),
    known.includes('widget') ? true : tokenUsed('/api/widget/token'),
    known.includes('atajo') ? true : tokenUsed('/api/pending/token'),
  ])
  for (const result of [verticals, budget, tag, complete, expense]) if (result.error) throw result.error
  const any = (result: { data: unknown[] | null }) => (result.data?.length ?? 0) > 0
  return {
    verticales: any(verticals),
    presupuesto: any(budget),
    tag: any(tag),
    gasto: any(complete),
    anyExpense: any(expense),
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
  /** Paso que está haciendo ahora en otra pantalla */
  active: GuideStepId | null
  /** Ocultó el aviso de Inicio */
  dismissed: boolean
  /** La terminó: no se le vuelve a avisar */
  finished: boolean
  /** Último cambio, para quedarse con el más reciente entre dispositivos */
  at: number
}

const EMPTY: GuideProgress = { done: [], skipped: [], active: null, dismissed: false, finished: false, at: 0 }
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
    active: stepIds([raw.active])[0] ?? null,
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

/** Guarda el progreso en el dispositivo y en la cuenta: en iPhone, Safari y la app instalada no comparten datos. */
export function writeGuideProgress(supabase: Client, idUser: string, patch: Partial<GuideProgress>): GuideProgress {
  const next = { ...readGuideProgress(idUser), ...patch, at: Date.now() }
  storeLocal(idUser, next)
  const { active: _active, ...shared } = next
  supabase.auth
    .updateUser({ data: { [META_KEY]: shared } })
    .then(({ error }) => error && console.warn('El progreso de la guía solo se ha guardado en este dispositivo:', error.message))
    .catch(() => undefined)
  return next
}

/** El paso en curso es de este dispositivo: no hace falta guardarlo en la cuenta. */
export function setActiveStep(idUser: string, active: GuideStepId | null): GuideProgress {
  const next = { ...readGuideProgress(idUser), active }
  storeLocal(idUser, next)
  return next
}

/** Trae el progreso de la cuenta si es más reciente que el de este dispositivo. */
export async function syncGuideProgress(supabase: Client, idUser: string): Promise<GuideProgress> {
  const local = readGuideProgress(idUser)
  try {
    const { data } = await supabase.auth.getUser()
    const remote = parseProgress(data.user?.user_metadata?.[META_KEY])
    if (!remote || remote.at <= local.at) return local
    const next = { ...remote, active: local.active }
    storeLocal(idUser, next)
    return next
  } catch {
    return local
  }
}
