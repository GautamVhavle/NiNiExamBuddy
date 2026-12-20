// NiNi's reactions to what the learner just answered. Pools live in
// `copy.onboarding.reactions` (pool[0] is the plain line used in Seedha mode
// and at roast level 0). `reactionFor` is pure and deterministic per answer so
// a line never flickers between renders.
import { useEffect, useMemo, useState } from 'react'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import type { HinglishMix, StudyStage, TeachingStyle } from '@shared/types'
import type { MascotMood } from '@/components/brand/Mascot'
import { copy, pickLine } from '@/copy'
import { useSettings } from '@/stores/settings'
import type { CopyTone } from '@/stores/settings'
import { ONBOARDING_STEPS } from '../onboarding-steps'
import type { OnboardingDraft, OnboardingStepId } from '../onboarding-steps'
import type { OnboardingPick } from './use-onboarding-draft'

const REACTION_DEBOUNCE_MS = 250
/** Auto-advance waits this long when NiNi has a reaction to show first. */
export const REACTION_HOLD_MS = 1500

const STAGE_POOLS: Record<StudyStage, readonly string[]> = copy.onboarding.reactions.stage
const SUBJECT_POOLS: Record<string, readonly string[]> = copy.onboarding.reactions.subject
const INTEREST_POOLS: Record<string, readonly string[]> = copy.onboarding.reactions.interest
const STYLE_POOLS: Record<TeachingStyle, readonly string[]> = copy.onboarding.reactions.style
const HINGLISH_POOLS: Record<HinglishMix, readonly string[]> = copy.onboarding.reactions.hinglish
const ROAST_POOLS: Record<number, readonly string[]> = copy.onboarding.reactions.roast
const BUDDY_POOLS: Record<string, readonly string[]> = copy.onboarding.reactions.buddy

function stepRank(stepId: OnboardingStepId): number {
  return ONBOARDING_STEPS.findIndex((step) => step.id === stepId)
}

function choose(pool: readonly string[] | undefined, key: string, soft: boolean): string | null {
  if (!pool || pool.length === 0) return null
  const plain = pool[0]
  if (plain === undefined) return null
  return pickLine(soft ? [plain] : pool, key) || null
}

/**
 * The reaction line for an answer on `stepId`, or null when there is nothing
 * to say. `pick` is the value just touched (empty string means "the list just
 * became empty").
 */
export function reactionFor(
  stepId: OnboardingStepId,
  draft: OnboardingDraft,
  pick: string | null,
  tone: CopyTone = useSettings.getState().copyTone,
): string | null {
  const revealedLevel = stepRank(stepId) >= stepRank('vibe') ? draft.roastLevel : 2
  const soft = tone === 'seedha' || revealedLevel === 0

  switch (stepId) {
    case 'stage': {
      if (!draft.stage) return null
      return choose(STAGE_POOLS[draft.stage], `stage:${draft.stage}`, soft)
    }
    case 'scary':
    case 'strong': {
      const list = stepId === 'scary' ? draft.scarySubjects : draft.strongSubjects
      const pools = copy.onboarding.reactions.subject
      if (list.length === 0) {
        return choose(stepId === 'scary' ? pools.scaryEmpty : pools.strongEmpty, `${stepId}:empty`, soft)
      }
      const subject = pick && list.includes(pick) ? pick : list[list.length - 1]
      if (!subject) return null
      const pool =
        SUBJECT_POOLS[subject] ??
        (stepId === 'scary' ? pools.scaryGeneric : pools.strongGeneric)
      return choose(pool, `${stepId}:${subject}`, soft)
    }
    case 'interests': {
      if (!pick || !draft.interests.includes(pick)) return null
      return choose(INTEREST_POOLS[pick], `interest:${pick}`, soft)
    }
    case 'style': {
      if (!draft.learnStyle) return null
      return choose(STYLE_POOLS[draft.learnStyle], `style:${draft.learnStyle}`, soft)
    }
    case 'vibe': {
      if (pick === 'roast') {
        const level = draft.roastLevel
        return choose(ROAST_POOLS[level], `roast:${level}`, level === 0 ? true : soft)
      }
      if (pick === 'hinglish') {
        return choose(HINGLISH_POOLS[draft.hinglish], `hinglish:${draft.hinglish}`, soft)
      }
      return null
    }
    case 'goal': {
      const hasGoal = draft.examGoal.trim().length > 0 || draft.examDate.length > 0
      return choose(
        hasGoal ? copy.onboarding.reactions.goal.set : copy.onboarding.reactions.goal.empty,
        hasGoal ? 'goal:set' : 'goal:empty',
        soft,
      )
    }
    case 'buddy': {
      if (!BUILT_IN_PERSONAS.some((persona) => persona.id === draft.personaId)) return null
      return choose(BUDDY_POOLS[draft.personaId], `buddy:${draft.personaId}`, soft)
    }
    case 'name':
      return null
  }
}

type SettledReaction = {
  stepId: OnboardingStepId
  draft: OnboardingDraft
  pickValue: string | null
}

/** Debounced reaction line for the current step; resets when the step changes. */
export function useReaction(
  stepId: OnboardingStepId,
  draft: OnboardingDraft,
  pick: OnboardingPick | null,
): string | null {
  const copyTone = useSettings((state) => state.copyTone)
  const [settled, setSettled] = useState<SettledReaction | null>(null)

  useEffect(() => {
    setSettled(null)
  }, [stepId])

  useEffect(() => {
    if (!pick || pick.stepId !== stepId) return
    const pickValue = pick.value === '' ? null : pick.value
    const snapshot = draft
    const timeout = window.setTimeout(() => {
      setSettled({ stepId, draft: snapshot, pickValue })
    }, REACTION_DEBOUNCE_MS)
    return () => window.clearTimeout(timeout)
  }, [stepId, pick, draft])

  return useMemo(() => {
    if (!settled || settled.stepId !== stepId) return null
    return reactionFor(stepId, settled.draft, settled.pickValue, copyTone)
  }, [settled, stepId, copyTone])
}

/**
 * NiNi's visible mood while an answer reaction is showing. Presentational
 * only: the auto-advance timers stay in the step handlers (350 ms, or 1.5 s
 * when a reaction exists).
 */
export function reactionMood(
  stepId: OnboardingStepId,
  draft: OnboardingDraft,
  pick: string | null,
  baseMood?: MascotMood,
): MascotMood {
  let mood: MascotMood =
    stepId === 'vibe' && pick === 'roast' && draft.roastLevel >= 3 ? 'shocked' : 'celebrating'
  if (baseMood && mood === baseMood) {
    mood = baseMood === 'celebrating' ? 'smug' : 'celebrating'
  }
  return mood
}
