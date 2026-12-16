// server/ai/models.ts, server-only model routing (PLAN §4.2, docs/ai-engineering §9)
// Provider model ids live only in this file and are never sent to the client.
import { TIERS } from '../../shared/tiers.ts'
import type { StudioModelChoice, TierId } from '../../shared/types.ts'

export type ModelId = 'deepseek-v4.1-flash' | 'deepseek-v4-pro'
export type ModelEffort = 'low' | 'high' | 'max'
export type ModelPurpose =
  | 'chat'
  | 'digest'
  | 'title'
  | 'compaction'
  | 'memory'
  | 'quiz'
  | 'game'
  | 'cheatsheet'
  | 'visual'

export type ModelRoute = {
  model: ModelId
  effort: ModelEffort
  vision: boolean
  teachMode: boolean
}

const FLASH_MODEL: ModelId = 'deepseek-v4.1-flash'
const PRO_MODEL: ModelId = 'deepseek-v4-pro'

export const MODEL_ROUTES: Record<TierId, ModelRoute> = {
  chhota: { model: FLASH_MODEL, effort: 'low', vision: true, teachMode: false },
  medium: { model: FLASH_MODEL, effort: 'high', vision: true, teachMode: false },
  bada: { model: PRO_MODEL, effort: 'high', vision: false, teachMode: false },
  xl: { model: PRO_MODEL, effort: 'max', vision: false, teachMode: false },
  baahubali: { model: PRO_MODEL, effort: 'max', vision: false, teachMode: true },
}

/**
 * - `'tier'` → follow MODEL_ROUTES[tier] (chat model, effort and output budget).
 * - `'quiz-tier'` → flash for chhota/medium, pro for bada+ (docs/ai-engineering §9 quiz row).
 */
export type PurposeModel = ModelId | 'tier' | 'quiz-tier'
export type PurposeEffort = ModelEffort | 'tier' | 'tiered-light'

export type PurposeParams = {
  model: PurposeModel
  effort: PurposeEffort
  temperature: number
  maxOutputTokens: number | 'tier'
  timeoutMs: number
}

// docs/ai-engineering §9, model routing & parameters.
export const PURPOSE_PARAMS: Record<ModelPurpose, PurposeParams> = {
  chat: { model: 'tier', effort: 'tier', temperature: 0.8, maxOutputTokens: 'tier', timeoutMs: 300_000 },
  digest: { model: FLASH_MODEL, effort: 'low', temperature: 0.7, maxOutputTokens: 400, timeoutMs: 15_000 },
  title: { model: FLASH_MODEL, effort: 'low', temperature: 0.7, maxOutputTokens: 400, timeoutMs: 15_000 },
  compaction: { model: FLASH_MODEL, effort: 'low', temperature: 0.2, maxOutputTokens: 900, timeoutMs: 20_000 },
  memory: { model: FLASH_MODEL, effort: 'low', temperature: 0.1, maxOutputTokens: 400, timeoutMs: 15_000 },
  quiz: { model: 'quiz-tier', effort: 'tiered-light', temperature: 0.7, maxOutputTokens: 16_000, timeoutMs: 270_000 },
  game: { model: 'quiz-tier', effort: 'tiered-light', temperature: 0.85, maxOutputTokens: 12_000, timeoutMs: 180_000 },
  cheatsheet: { model: 'quiz-tier', effort: 'tiered-light', temperature: 0.6, maxOutputTokens: 5_000, timeoutMs: 150_000 },
  visual: { model: 'quiz-tier', effort: 'tiered-light', temperature: 0.65, maxOutputTokens: 5_000, timeoutMs: 150_000 },
}

export type ModelChoiceInput = {
  tier: TierId
  purpose: ModelPurpose
  hasImages: boolean
  /** Optional user pick from the studio dialogs (auto / fast / pro). */
  modelPreference?: StudioModelChoice
}

export type ResolvedModelChoice = {
  model: ModelId
  effort: ModelEffort
  temperature: number
  maxOutputTokens: number
  timeoutMs: number
  fellBack: boolean
  teachMode: boolean
}

function isSmallTier(tier: TierId): boolean {
  return tier === 'chhota' || tier === 'medium'
}

function resolvePurposeModel(model: PurposeModel, tier: TierId): ModelId {
  if (model === 'tier') return MODEL_ROUTES[tier].model
  if (model === 'quiz-tier') return isSmallTier(tier) ? FLASH_MODEL : PRO_MODEL
  return model
}

function resolvePurposeEffort(effort: PurposeEffort, tier: TierId): ModelEffort {
  if (effort === 'tier') return MODEL_ROUTES[tier].effort
  // Lightweight tiers run the fast model at low effort; bigger tiers get high effort.
  if (effort === 'tiered-light') return isSmallTier(tier) ? 'low' : 'high'
  return effort
}

/**
 * Pure resolution of tier + purpose + images → provider model, effort and request params.
 * Kept separate from `createChatModel` so routing can be verified without constructing a client.
 */
export function resolveModelChoice(input: ModelChoiceInput): ResolvedModelChoice {
  const route = MODEL_ROUTES[input.tier]
  const params = PURPOSE_PARAMS[input.purpose]
  const isChat = input.purpose === 'chat'

  let model = resolvePurposeModel(params.model, input.tier)
  let effort = resolvePurposeEffort(params.effort, input.tier)
  if (input.modelPreference === 'fast') {
    model = FLASH_MODEL
    effort = 'low'
  } else if (input.modelPreference === 'pro') {
    model = PRO_MODEL
    effort = 'high'
  }
  const maxOutputTokens =
    params.maxOutputTokens === 'tier'
      ? TIERS[input.tier].budgets.maxOutputTokens
      : params.maxOutputTokens

  // Vision fallback (PLAN §4.2, Review Focus 2): text-only levels route an image turn to flash.
  // Per §9 chat effort is per level, so the level's effort stays; teach mode is a tier feature.
  let fellBack = false
  if (isChat && input.hasImages && !route.vision) {
    model = FLASH_MODEL
    fellBack = true
  }

  return {
    model,
    effort,
    temperature: params.temperature,
    maxOutputTokens,
    timeoutMs: params.timeoutMs,
    fellBack,
    teachMode: isChat && route.teachMode,
  }
}
