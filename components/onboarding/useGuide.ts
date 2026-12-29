'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import {
  GUIDE_EVENT,
  GUIDE_STEPS,
  loadGuideFacts,
  readGuideProgress,
  setActiveStep,
  syncGuideProgress,
  writeGuideProgress,
  type GuideFacts,
  type GuideProgress,
  type GuideStepId,
} from '@/lib/onboarding'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function useGuide(idFamily: string, idUser: string) {
  const [progress, setProgress] = useState<GuideProgress | null>(null)
  const [facts, setFacts] = useState<GuideFacts | null>(null)
  const [error, setError] = useState(false)
  const [android, setAndroid] = useState(false)
  const lastRun = useRef(0)

  const refresh = useCallback(async () => {
    const run = ++lastRun.current
    try {
      const next = await loadGuideFacts(supabase, idFamily, idUser, readGuideProgress(idUser).done)
      if (run !== lastRun.current) return
      setFacts(next)
      setError(false)
    } catch (err) {
      console.warn('No se pudo comprobar el progreso de la guía:', err)
      if (run === lastRun.current) setError(true)
    }
  }, [idFamily, idUser])

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    setAndroid(/android/i.test(navigator.userAgent))
    syncGuideProgress(supabase, idUser).then((synced) => {
      if (!alive) return
      const installed = isStandalone() && !synced.done.includes('instalar')
      setProgress(installed ? writeGuideProgress(supabase, idUser, { done: [...synced.done, 'instalar'] }) : synced)
      refresh()
    })
    // Se espera a que acabe de guardar: aceptar varias verticales avisa una vez por cada una
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 900)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') later()
    }
    window.addEventListener(GUIDE_EVENT, later)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearTimeout(timer)
      window.removeEventListener(GUIDE_EVENT, later)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [idUser, refresh])

  const steps = useMemo(
    () =>
      GUIDE_STEPS.filter((step) => !(android && step.iphoneOnly)).map((step) => {
        const checked = facts ? (facts as Record<string, boolean>)[step.id] === true : false
        const done = checked || (progress?.done.includes(step.id) ?? false)
        return { ...step, done, checked, skipped: !done && (progress?.skipped.includes(step.id) ?? false) }
      }),
    [android, facts, progress]
  )
  const pending = steps.filter((step) => !step.done && !step.skipped)

  const write = (patch: Partial<GuideProgress>) => setProgress(writeGuideProgress(supabase, idUser, patch))
  const current = () => readGuideProgress(idUser)

  return {
    ready: progress !== null && facts !== null,
    error: error && facts === null,
    progress,
    facts,
    android,
    steps,
    remaining: pending.length,
    next: pending[0] ?? null,
    refresh,
    setActive: (id: GuideStepId | null) => setProgress(setActiveStep(idUser, id)),
    markDone: (id: GuideStepId) =>
      write({ done: [...current().done.filter((item) => item !== id), id], skipped: current().skipped.filter((item) => item !== id) }),
    skip: (id: GuideStepId) => write({ skipped: [...current().skipped.filter((item) => item !== id), id], active: null }),
    undo: (id: GuideStepId) =>
      write({ done: current().done.filter((item) => item !== id), skipped: current().skipped.filter((item) => item !== id), finished: false }),
    dismiss: () => write({ dismissed: true }),
    finish: () => write({ finished: true, active: null }),
  }
}
