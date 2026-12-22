// server/ai/models.ts, server-only model routing (PLAN §4.2, docs/ai-engineering §9)
// Provider model ids live only in this file and are never sent to the client.
import { TIERS } from '../../shared/tiers.ts'
import type { StudioModelChoice, TierId } from '../../shared/types.ts'

export type ModelId = 'deepseek-v4.1-flash' | 'deepseek-v4-pro'
/**
 * `'none'` disables provider reasoning. The OpenCode gateway ignores `'low'`
 * (it reasons just as much as when the parameter is omitted), which used to
 * burn the whole output budget before the first visible token on the studio
 * HTML writers. `'none'` was verified to report zero reasoning tokens.
 */
export type ModelEffort = 'none' | 'low' | 'high' | 'max'
export type ModelPurpose =
  | 'chat'
  | 'digest'
  | 'title'
  | 'compaction'
  | 'memory'
  | 'meme'
  | 'learn-probe'
  | 'quiz'
  | 'studio-build'
  | 'studio-repair'
  | 'studio-verify'
  | 'flashcards'

/** Studio purposes whose output is a raw HTML document. */
export const STUDIO_HTML_PURPOSES: ReadonlySet<ModelPurpose> = new Set([
  'studio-build',
  'studio-repair',
])

/**
 * Purposes that pick the model from the learner's `fast / pro` pick but keep
 * their own effort (`none`): forcing `high` for `pro` would re-enable reasoning
 * and burn the output budget before the first visible token.
 */
export const MODEL_CHOICE_EFFORT_LOCKED_PURPOSES: ReadonlySet<ModelPurpose> = new Set([
  ...STUDIO_HTML_PURPOSES,
  'studio-verify',
  'flashcards',
])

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
  // Side-calls run after the answer and gate the stream's `finish`; `none` keeps them at 1-3 s
  // (with `low` the gateway reasons fully and they hit the timeout every turn).
  digest: { model: FLASH_MODEL, effort: 'none', temperature: 0.7, maxOutputTokens: 400, timeoutMs: 8_000 },
  title: { model: FLASH_MODEL, effort: 'none', temperature: 0.7, maxOutputTokens: 400, timeoutMs: 8_000 },
  compaction: { model: FLASH_MODEL, effort: 'none', temperature: 0.2, maxOutputTokens: 900, timeoutMs: 10_000 },
  memory: { model: FLASH_MODEL, effort: 'none', temperature: 0.1, maxOutputTokens: 400, timeoutMs: 8_000 },
  // Occasional side-call meme picker: curated template + captions only, never the main reply.
  meme: { model: FLASH_MODEL, effort: 'none', temperature: 0.85, maxOutputTokens: 300, timeoutMs: 7_000 },
  // Occasional self-learning probe: one tiny scoped question with 2-4 pre-written option insights.
  'learn-probe': { model: FLASH_MODEL, effort: 'none', temperature: 0.75, maxOutputTokens: 600, timeoutMs: 8_000 },
  quiz: { model: 'quiz-tier', effort: 'tiered-light', temperature: 0.7, maxOutputTokens: 16_000, timeoutMs: 270_000 },
  'studio-build': { model: 'quiz-tier', effort: 'none', temperature: 0.8, maxOutputTokens: 14_000, timeoutMs: 230_000 },
  'studio-repair': { model: FLASH_MODEL, effort: 'none', temperature: 0.3, maxOutputTokens: 18_000, timeoutMs: 150_000 },
  // Separate QA pass after the build (cheat sheets and visuals): structured verdict only, never HTML.
  'studio-verify': { model: FLASH_MODEL, effort: 'none', temperature: 0.1, maxOutputTokens: 1_800, timeoutMs: 45_000 },
  // Structured flip-card decks: same model routing as quiz, no reasoning burn.
  flashcards: { model: 'quiz-tier', effort: 'none', temperature: 0.75, maxOutputTokens: 8_000, timeoutMs: 150_000 },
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
  // Small tiers skip reasoning entirely: the gateway ignores `low` and reasons fully.
  if (effort === 'tiered-light') return isSmallTier(tier) ? 'none' : 'high'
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
  if (MODEL_CHOICE_EFFORT_LOCKED_PURPOSES.has(input.purpose)) {
    // Studio writers and flashcards pick the model from the learner's choice but
    // keep their own effort (`none`): forcing `high` for `pro` would re-enable reasoning.
    if (input.modelPreference === 'fast') model = FLASH_MODEL
    else if (input.modelPreference === 'pro') model = PRO_MODEL
  } else if (input.modelPreference === 'fast') {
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
