// src/features/studio/context.ts, device detection + budgeted request context
// shared by the mini game, cheat sheet and one-page visualisation dialogs.
import { nanoid } from 'nanoid'
import { LIMITS } from '@shared/limits'
import { TIERS } from '@shared/tiers'
import type {
  NiniUIMessage,
  PersonaConfig,
  StudioBaseRequestBody,
  StudioDeviceInfo,
  StudioFormFactor,
  StudioModelChoice,
  TierId,
} from '@shared/types'
import { selectSoulPayload } from '@/features/memory/select'
import { searchStudyMaterial } from '@/features/study/search'
import { buildTranscript, lastUserText } from '@/features/quiz/quiz-context'

const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/

export function detectStudioDevice(): StudioDeviceInfo {
  if (typeof window === 'undefined') {
    return {
      formFactor: 'desktop',
      width: 1280,
      height: 800,
      touch: false,
      orientation: 'landscape',
    }
  }
  const width = Math.round(window.innerWidth || window.screen.width || 1280)
  const height = Math.round(window.innerHeight || window.screen.height || 800)
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const touch =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0))
  const phoneUa = /Android|iPhone|iPod|Windows Phone|Mobile/i.test(ua)
  const tabletUa = /iPad|Tablet/i.test(ua)
  let formFactor: StudioFormFactor
  if (phoneUa || (width < 768 && !tabletUa)) formFactor = 'mobile'
  else if (tabletUa || width < 1024) formFactor = 'tablet'
  else formFactor = 'desktop'
  return {
    formFactor,
    width,
    height,
    touch,
    orientation: width >= height ? 'landscape' : 'portrait',
  }
}

export type BuildStudioBaseOptions = {
  prompt: string
  topic?: string
  model: StudioModelChoice
  tier: TierId
  persona: PersonaConfig
  threadId?: string | null
  messages?: readonly NiniUIMessage[]
  notebookId?: string | null
  device?: StudioDeviceInfo
}

export async function buildStudioBaseRequest(
  options: BuildStudioBaseOptions,
): Promise<StudioBaseRequestBody> {
  const prompt = options.prompt.trim().slice(0, LIMITS.studioPromptChars)
  const topic = options.topic?.trim().slice(0, LIMITS.studioTopicChars) ?? ''
  const messages = options.messages ?? []
  const transcript = buildTranscript(messages)
  const query = prompt || topic || lastUserText(messages) || 'study'
  let soul: StudioBaseRequestBody['soul'] = { profile: null, memories: [], struggles: [] }
  try {
    soul = await selectSoulPayload({
      query,
      budget: TIERS[options.tier].budgets.soulTokens,
    })
  } catch {
    // Storage blocked: generation still works with a blank soul.
  }
  let context: StudioBaseRequestBody['context'] = []
  if (options.threadId && messages.length > 0) {
    try {
      context = await searchStudyMaterial({
        threadId: options.threadId,
        notebookId: options.notebookId ?? null,
        query,
        pinnedDocIds: [],
        tokenBudget: LIMITS.studioContextTokens,
      })
    } catch {
      context = []
    }
  }
  const safeThreadId =
    options.threadId && SAFE_ID.test(options.threadId)
      ? options.threadId
      : `studio-${nanoid(10)}`
  return {
    threadId: safeThreadId,
    tier: options.tier,
    persona: options.persona,
    soul,
    prompt,
    ...(topic ? { topic } : {}),
    model: options.model,
    device: options.device ?? detectStudioDevice(),
    transcript,
    context,
  }
}
