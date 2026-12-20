// State machine for "Pehle intro": draft, step navigation with a transition
// lock, validation, auto-advance scheduling, optimistic resume and the submit
// lifecycle (`editing` -> `saving` -> `celebrating` -> `done`).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LIMITS } from '@shared/limits'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Soul } from '@shared/types'
import { haptic } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import {
  buildSoulFromDraft,
  createOnboardingDraft,
  ONBOARDING_STEP_COUNT,
  ONBOARDING_STEPS,
  onboardingError,
} from '../onboarding-steps'
import type {
  ListKey,
  OnboardingDraft,
  OnboardingStep,
  OnboardingStepId,
  StepError,
} from '../onboarding-steps'
import { clearResume, readResume, writeResume } from './resume'

export type OnboardingPhase = 'editing' | 'saving' | 'celebrating' | 'done'

/** The answer the learner just touched, used to drive NiNi's reactions. */
export type OnboardingPick = { stepId: OnboardingStepId; value: string; nonce: number }

export type OnboardingDraftApi = {
  step: OnboardingStep
  stepIndex: number
  total: number
  direction: number
  draft: OnboardingDraft
  error: StepError | null
  phase: OnboardingPhase
  pick: OnboardingPick | null
  /** True when this mount restored an unfinished draft from sessionStorage. */
  restored: boolean
  update: (patch: Partial<OnboardingDraft>, pick?: string) => void
  toggle: (key: ListKey, value: string) => boolean
  addCustom: (key: ListKey, value: string, baseOptions: readonly string[]) => boolean
  next: () => void
  back: () => void
  scheduleNext: (delayMs?: number) => void
  goTo: (index: number) => void
  releaseTransition: () => void
  skip: () => void
  continueNow: () => void
}

export type UseOnboardingDraftOptions<Result> = {
  /** Resume defaults (Settings › Tu "Intro dobara de"). */
  initial?: Soul
  /** Restore and persist progress in sessionStorage (page variant only). */
  resume: boolean
  /** How long the ADMITTED ceremony stays before moving on. */
  ceremonyMs: number
  onDone: (soul: Soul, personaId: string) => Result | Promise<Result>
  onFinished?: (result: Result) => void
  onSkip: () => void
}

const AUTO_ADVANCE_MS = 350
const RESUME_DEBOUNCE_MS = 200
const TRANSITION_SAFETY_MS = 700

export function useOnboardingDraft<Result>({
  initial,
  resume,
  ceremonyMs,
  onDone,
  onFinished,
  onSkip,
}: UseOnboardingDraftOptions<Result>): OnboardingDraftApi {
  const [defaultPersonaId] = useState(() => {
    const saved = useSettings.getState().defaultPersonaId.trim()
    return saved.length > 0 ? saved : DEFAULT_PERSONA_ID
  })

  const [restored] = useState(() => (resume && !initial ? readResume() : null))
  const [draft, setDraft] = useState<OnboardingDraft>(
    () => restored?.draft ?? createOnboardingDraft(initial, defaultPersonaId),
  )
  const [stepIndex, setStepIndex] = useState(restored?.stepIndex ?? 0)
  const [direction, setDirection] = useState(1)
  const [error, setError] = useState<StepError | null>(null)
  const [phase, setPhase] = useState<OnboardingPhase>('editing')
  const [pick, setPick] = useState<OnboardingPick | null>(null)

  const mountedRef = useRef(true)
  const lockedRef = useRef(false)
  const lockSafetyRef = useRef<number | null>(null)
  const submittingRef = useRef(false)
  const finishedRef = useRef(false)
  const nonceRef = useRef(0)
  const autoTimerRef = useRef<number | null>(null)
  const ceremonyTimerRef = useRef<number | null>(null)
  const resultRef = useRef<Result | undefined>(undefined)
  const callbacksRef = useRef({ onDone, onFinished, onSkip, ceremonyMs })

  const safeIndex = Math.min(Math.max(stepIndex, 0), ONBOARDING_STEP_COUNT - 1)
  const step = ONBOARDING_STEPS[safeIndex] ?? ONBOARDING_STEPS[0]
  if (!step) throw new Error('ONBOARDING_STEPS is empty')
  const total = ONBOARDING_STEP_COUNT

  useEffect(() => {
    callbacksRef.current = { onDone, onFinished, onSkip, ceremonyMs }
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (autoTimerRef.current !== null) window.clearTimeout(autoTimerRef.current)
      if (ceremonyTimerRef.current !== null) window.clearTimeout(ceremonyTimerRef.current)
      if (lockSafetyRef.current !== null) window.clearTimeout(lockSafetyRef.current)
    }
  }, [])

  const cancelAuto = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current)
      autoTimerRef.current = null
    }
  }, [])

  // Persist unfinished progress so a reload lands on the same step.
  useEffect(() => {
    if (!resume || phase !== 'editing') return
    const timeout = window.setTimeout(() => {
      writeResume({ stepIndex: safeIndex, draft })
    }, RESUME_DEBOUNCE_MS)
    return () => window.clearTimeout(timeout)
  }, [resume, phase, safeIndex, draft])

  const update = useCallback(
    (patch: Partial<OnboardingDraft>, pickValue?: string) => {
      setDraft((previous) => ({ ...previous, ...patch }))
      setError(null)
      if (pickValue !== undefined) {
        nonceRef.current += 1
        setPick({ stepId: step.id, value: pickValue, nonce: nonceRef.current })
      }
    },
    [step.id],
  )

  const toggle = useCallback(
    (key: ListKey, value: string): boolean => {
      const list = draft[key]
      if (list.includes(value)) {
        const nextList = list.filter((item) => item !== value)
        setDraft((previous) => ({ ...previous, [key]: nextList }))
        setError(null)
        if (nextList.length === 0) {
          nonceRef.current += 1
          setPick({ stepId: step.id, value: '', nonce: nonceRef.current })
        }
        return true
      }
      if (list.length >= LIMITS.soul.listItems) {
        setError(onboardingError(step.id, 'listMax'))
        return false
      }
      const patch: Partial<OnboardingDraft> = { [key]: [...list, value] }
      if (key === 'scarySubjects') {
        patch.strongSubjects = draft.strongSubjects.filter((item) => item !== value)
      }
      if (key === 'strongSubjects') {
        patch.scarySubjects = draft.scarySubjects.filter((item) => item !== value)
      }
      setDraft((previous) => ({ ...previous, ...patch }))
      setError(null)
      nonceRef.current += 1
      setPick({ stepId: step.id, value, nonce: nonceRef.current })
      return true
    },
    [draft, step.id],
  )

  const addCustom = useCallback(
    (key: ListKey, rawValue: string, baseOptions: readonly string[]): boolean => {
      const value = rawValue.trim().replace(/\s+/g, ' ')
      if (!value) return false
      if (value.length > LIMITS.soul.examGoal) {
        setError(onboardingError(step.id, 'customTooLong'))
        return false
      }
      const existing =
        draft[key].find((item) => item.toLowerCase() === value.toLowerCase()) ??
        baseOptions.find((item) => item.toLowerCase() === value.toLowerCase())
      const nextValue = existing ?? value
      if (draft[key].includes(nextValue)) {
        setError(null)
        return true
      }
      if (draft[key].length >= LIMITS.soul.listItems) {
        setError(onboardingError(step.id, 'listMax'))
        return false
      }
      const patch: Partial<OnboardingDraft> = { [key]: [...draft[key], nextValue] }
      if (key === 'scarySubjects') {
        patch.strongSubjects = draft.strongSubjects.filter((item) => item !== nextValue)
      }
      if (key === 'strongSubjects') {
        patch.scarySubjects = draft.scarySubjects.filter((item) => item !== nextValue)
      }
      setDraft((previous) => ({ ...previous, ...patch }))
      setError(null)
      nonceRef.current += 1
      setPick({ stepId: step.id, value: nextValue, nonce: nonceRef.current })
      return true
    },
    [draft, step.id],
  )

  const lockTransition = useCallback(() => {
    lockedRef.current = true
    if (lockSafetyRef.current !== null) window.clearTimeout(lockSafetyRef.current)
    lockSafetyRef.current = window.setTimeout(() => {
      lockedRef.current = false
      lockSafetyRef.current = null
    }, TRANSITION_SAFETY_MS)
  }, [])

  const releaseTransition = useCallback(() => {
    lockedRef.current = false
    if (lockSafetyRef.current !== null) {
      window.clearTimeout(lockSafetyRef.current)
      lockSafetyRef.current = null
    }
  }, [])

  const moveTo = useCallback(
    (index: number, nextDirection: number) => {
      cancelAuto()
      setError(null)
      setPick(null)
      setDirection(nextDirection)
      setStepIndex(index)
      lockTransition()
    },
    [cancelAuto, lockTransition],
  )

  const finishNow = useCallback(() => {
    if (finishedRef.current) return
    finishedRef.current = true
    if (ceremonyTimerRef.current !== null) {
      window.clearTimeout(ceremonyTimerRef.current)
      ceremonyTimerRef.current = null
    }
    setPhase('done')
    callbacksRef.current.onFinished?.(resultRef.current as Result)
  }, [])

  const submit = useCallback(() => {
    if (submittingRef.current) return
    submittingRef.current = true
    cancelAuto()
    setError(null)
    setPhase('saving')
    const soul = buildSoulFromDraft(draft)
    const personaId = draft.personaId
    void (async () => {
      try {
        const result = await callbacksRef.current.onDone(soul, personaId)
        if (!mountedRef.current) return
        resultRef.current = result
        if (resume) clearResume()
        setPhase('celebrating')
        ceremonyTimerRef.current = window.setTimeout(() => {
          ceremonyTimerRef.current = null
          finishNow()
        }, callbacksRef.current.ceremonyMs)
      } catch {
        if (!mountedRef.current) return
        submittingRef.current = false
        setPhase('editing')
        setError(onboardingError('general', 'saveFailed'))
      }
    })()
  }, [cancelAuto, draft, finishNow, resume])

  const next = useCallback(() => {
    if (submittingRef.current || lockedRef.current || phase !== 'editing') return
    const validationError = step.validate(draft)
    if (validationError) {
      setError(validationError)
      return
    }
    if (safeIndex >= total - 1) {
      submit()
      return
    }
    haptic('tap')
    moveTo(safeIndex + 1, 1)
  }, [draft, moveTo, phase, safeIndex, step, submit, total])

  const goNextRef = useRef(next)
  useEffect(() => {
    goNextRef.current = next
  })

  const scheduleNext = useCallback(
    (delayMs: number = AUTO_ADVANCE_MS) => {
      cancelAuto()
      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null
        goNextRef.current()
      }, delayMs)
    },
    [cancelAuto],
  )

  const back = useCallback(() => {
    if (submittingRef.current || phase !== 'editing' || lockedRef.current || safeIndex === 0) return
    haptic('tap')
    moveTo(safeIndex - 1, -1)
  }, [moveTo, phase, safeIndex])

  const goTo = useCallback(
    (index: number) => {
      if (submittingRef.current || phase !== 'editing' || lockedRef.current) return
      const target = Math.min(Math.max(index, 0), total - 1)
      if (target === safeIndex) return
      haptic('tap')
      moveTo(target, target > safeIndex ? 1 : -1)
    },
    [moveTo, phase, safeIndex, total],
  )

  const skip = useCallback(() => {
    if (submittingRef.current) return
    cancelAuto()
    if (resume) clearResume()
    callbacksRef.current.onSkip()
  }, [cancelAuto, resume])

  return useMemo<OnboardingDraftApi>(
    () => ({
      step,
      stepIndex: safeIndex,
      total,
      direction,
      draft,
      error,
      phase,
      pick,
      restored: restored !== null,
      update,
      toggle,
      addCustom,
      next,
      back,
      scheduleNext,
      goTo,
      releaseTransition,
      skip,
      continueNow: finishNow,
    }),
    [
      step,
      safeIndex,
      total,
      direction,
      draft,
      error,
      phase,
      pick,
      restored,
      update,
      toggle,
      addCustom,
      next,
      back,
      scheduleNext,
      goTo,
      releaseTransition,
      skip,
      finishNow,
    ],
  )
}
