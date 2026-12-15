/** Estado de la guía de primeros pasos, guardado en el propio dispositivo. */
export const ONBOARDING_STORAGE_KEY = 'mybrain-onboarding-v1'

export type OnboardingState = {
  /** Último paso abierto, para retomar donde se dejó */
  step: number
  /** Pasos marcados como hechos (por id) */
  done: string[]
  /** La guía se terminó o se descartó desde Inicio */
  dismissed: boolean
}

const EMPTY: OnboardingState = { step: 0, done: [], dismissed: false }

export function readOnboardingState(): OnboardingState {
  if (typeof window === 'undefined') return EMPTY
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<OnboardingState>
    return {
      step: typeof parsed.step === 'number' ? parsed.step : 0,
      done: Array.isArray(parsed.done) ? parsed.done.filter((id): id is string => typeof id === 'string') : [],
      dismissed: parsed.dismissed === true,
    }
  } catch {
    return EMPTY
  }
}

export function writeOnboardingState(patch: Partial<OnboardingState>): OnboardingState {
  const next = { ...readOnboardingState(), ...patch }
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Modo privado o almacenamiento lleno: la guía sigue funcionando, solo no recuerda el progreso
  }
  return next
}
