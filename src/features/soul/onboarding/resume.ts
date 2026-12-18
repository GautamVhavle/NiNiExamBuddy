// Unfinished "Pehle intro" progress in sessionStorage (page variant only).
// Restored data is validated field by field; any mismatch starts fresh.
import { LIMITS } from '@shared/limits'
import { scopedKey } from '@/lib/user-scope'
import {
  ADDRESS_OPTIONS,
  clampRoastLevel,
  HINGLISH_OPTIONS,
  ONBOARDING_STEP_COUNT,
  STAGE_OPTIONS,
  STYLE_OPTIONS,
} from '../onboarding-steps'
import type { OnboardingDraft } from '../onboarding-steps'

const RESUME_KEY = 'nini:onboarding-draft'
const RESUME_VERSION = 1

export type ResumeState = { stepIndex: number; draft: OnboardingDraft }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseList(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > LIMITS.soul.listItems) return null
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') return null
    const cleaned = item.trim()
    if (!cleaned || cleaned.length > LIMITS.soul.examGoal) return null
    out.push(cleaned)
  }
  return out
}

export function parseResume(raw: string | null): ResumeState | null {
  if (!raw) return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(data) || data.v !== RESUME_VERSION) return null
  const stepIndex = data.stepIndex
  if (
    typeof stepIndex !== 'number' ||
    !Number.isInteger(stepIndex) ||
    stepIndex < 0 ||
    stepIndex >= ONBOARDING_STEP_COUNT
  ) {
    return null
  }
  const d = data.draft
  if (!isRecord(d)) return null

  if (typeof d.name !== 'string' || d.name.length > LIMITS.soul.name) return null
  const addressAs =
    d.addressAs === null ? null : ADDRESS_OPTIONS.find((option) => option.value === d.addressAs)?.value
  if (addressAs === undefined) return null
  const stage =
    d.stage === null ? null : STAGE_OPTIONS.find((option) => option.value === d.stage)?.value
  if (stage === undefined) return null
  const scarySubjects = parseList(d.scarySubjects)
  const strongSubjects = parseList(d.strongSubjects)
  const interests = parseList(d.interests)
  if (!scarySubjects || !strongSubjects || !interests) return null
  const learnStyle =
    d.learnStyle === null
      ? null
      : STYLE_OPTIONS.find((option) => option.value === d.learnStyle)?.value
  if (learnStyle === undefined) return null
  const hinglish = HINGLISH_OPTIONS.find((option) => option.value === d.hinglish)?.value
  if (!hinglish) return null
  if (
    typeof d.roastLevel !== 'number' ||
    !Number.isFinite(d.roastLevel) ||
    d.roastLevel < 0 ||
    d.roastLevel > 5
  ) {
    return null
  }
  if (typeof d.examGoal !== 'string' || d.examGoal.length > LIMITS.soul.examGoal) return null
  if (typeof d.examDate !== 'string' || (d.examDate !== '' && !/^\d{4}-\d{2}$/.test(d.examDate))) {
    return null
  }
  // Built-in or custom character id; the buddy step re-checks the selection on screen.
  const personaId = d.personaId
  if (typeof personaId !== 'string' || personaId.trim().length === 0 || personaId.length > 64) {
    return null
  }

  return {
    stepIndex,
    draft: {
      name: d.name,
      addressAs,
      stage,
      scarySubjects,
      strongSubjects,
      interests,
      learnStyle,
      hinglish,
      roastLevel: clampRoastLevel(d.roastLevel),
      examGoal: d.examGoal,
      examDate: d.examDate,
      personaId,
    },
  }
}

export function readResume(): ResumeState | null {
  if (typeof window === 'undefined') return null
  try {
    return parseResume(window.sessionStorage.getItem(scopedKey(RESUME_KEY)))
  } catch {
    return null
  }
}

export function writeResume(state: ResumeState): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(
      scopedKey(RESUME_KEY),
      JSON.stringify({ v: RESUME_VERSION, stepIndex: state.stepIndex, draft: state.draft }),
    )
  } catch {
    // Storage full or blocked: the intro still works, it just cannot resume.
  }
}

export function clearResume(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(scopedKey(RESUME_KEY))
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
