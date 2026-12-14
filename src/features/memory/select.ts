import type { SoulPayload } from '@shared/types'
import { getSoul } from '@/lib/repos/soul'

export type SelectSoulPayloadInput = {
  query: string
  budget: number
}

/**
 * Selects the learner soul payload for a chat turn (docs/ai-engineering §6.4).
 *
 * STUB (Task 5.1): profile only. Pinned + ranked memories, shaky struggles and
 * `lastUsedAt` touches land in Task 7.4 behind this same signature.
 */
export async function selectSoulPayload(_input: SelectSoulPayloadInput): Promise<SoulPayload> {
  return { profile: await getSoul(), memories: [], struggles: [] }
}
