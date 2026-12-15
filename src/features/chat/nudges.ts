// src/features/chat/nudges.ts — idle-nudge selection (Task 7.5, design-system §3):
// suggestions from the latest reply first, then canned per-character pools
// personalised with the learner's name and scary subjects.
import type { Soul } from '@shared/types'
import { copy } from '@/copy'
import { useSettings } from '@/stores/settings'

export type PickNudgeInput = {
  suggestions?: string[]
  personaId: string
  soul: Soul | null
  seen: Set<string>
}

/** IdleNudge timings and per-thread session cap (design-system §3). */
export const NUDGE_TIMING = {
  emptyThreadMs: 8_000,
  afterReplyMs: 25_000,
  maxPerThread: 2,
} as const

const TOKEN = /\{(\w+)\}/g

/** Fills `{name}` / `{subject}`; returns null when a token has no value. */
function fillNudgeLine(
  line: string,
  vars: Record<string, string | undefined>,
): string | null {
  let missing = false
  const filled = line.replace(TOKEN, (_token, name: string) => {
    const value = vars[name]
    if (value === undefined || value === '') {
      missing = true
      return ''
    }
    return value
  })
  return missing ? null : filled
}

const POOLS: Readonly<Record<string, readonly string[]>> = copy.nudges.pools

/** Canned prompt pool for a character; custom personas fall back to NiNi. */
export function nudgePool(personaId: string): readonly string[] {
  return POOLS[personaId] ?? POOLS.nini ?? []
}

/**
 * Next nudge for the current idle state, or null when everything is seen.
 * Suggestions from the latest reply win (skipping `seen`); otherwise a canned
 * line from the character's pool, rotated without repeats via `seen`.
 */
export function pickNudge(input: PickNudgeInput): string | null {
  const { suggestions = [], personaId, soul, seen } = input

  for (const raw of suggestions) {
    const text = raw.trim()
    if (text.length > 0 && !seen.has(text)) return text
  }

  const name = soul?.name.trim() || undefined
  const scary = (soul?.scarySubjects ?? [])
    .map((subject) => subject.trim())
    .filter((subject) => subject.length > 0)
  const pool = nudgePool(personaId)
  const candidates: string[] = []

  for (let index = 0; index < pool.length; index += 1) {
    const line = pool[index]
    if (!line) continue
    // Rotate scary subjects across calls so repeated nudges stay fresh.
    const subject =
      scary.length > 0 ? scary[(seen.size + index) % scary.length] : undefined
    const filled = fillNudgeLine(line, { name, subject })
    if (filled === null || seen.has(filled) || candidates.includes(filled)) continue
    candidates.push(filled)
  }

  if (candidates.length === 0) return null
  // Seedha mode returns the plain first line (pool[0]); otherwise rotate via `seen`.
  if (useSettings.getState().copyTone === 'seedha') return candidates[0] ?? null
  return candidates[seen.size % candidates.length] ?? null
}
