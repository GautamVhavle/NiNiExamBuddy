// src/features/studio/context.ts, device detection + budgeted request context
// shared by the mini game, cheat sheet and one-page visualisation dialogs.
import { nanoid } from 'nanoid'
import { LIMITS } from '@shared/limits'
import { toWirePersona } from '@shared/persona-wire'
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
import type { StudioKind } from '@/lib/db'
import {
  listCheatSheets,
  listGames,
  listVisuals,
} from '@/lib/repos/studio'
import { buildThreadScope } from '@/lib/thread-context'
import { selectSoulPayload } from '@/features/memory/select'
import {
  collectAttachedDocIds,
  collectPinnedDocIds,
  latestAttachmentDocIds,
} from '@/features/study/attachment-scope'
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
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const touch = coarsePointer || maxTouchPoints > 0
  // iPadOS can request the desktop site (Macintosh UA) while still reporting multi-touch.
  const ipadOs = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)
  const android = /Android/i.test(ua)
  const tabletUa = ipadOs || /Tablet/i.test(ua) || (android && !/Mobile/i.test(ua))
  const mobileUa =
    /iPhone|iPod|Windows Phone/i.test(ua) ||
    (android && /Mobile/i.test(ua)) ||
    (!ipadOs && !tabletUa && /Mobile/i.test(ua))
  const desktopUa = /Windows NT|Macintosh|X11|CrOS/i.test(ua)
  let formFactor: StudioFormFactor
  if (tabletUa) formFactor = 'tablet'
  else if (mobileUa) formFactor = 'mobile'
  else if (desktopUa) formFactor = 'desktop'
  else if (touch && width < 768) formFactor = 'mobile'
  else if (touch && width < 1200) formFactor = 'tablet'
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
  const scope = buildThreadScope({
    ...(options.threadId ? { threadId: options.threadId } : {}),
    messages,
    extraText: [prompt, topic].filter((value) => value.length > 0).join('\n'),
  })
  let soul: StudioBaseRequestBody['soul'] = { profile: null, memories: [], struggles: [] }
  try {
    soul = await selectSoulPayload({
      query,
      budget: TIERS[options.tier].budgets.soulTokens,
      scope,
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
        pinnedDocIds: collectPinnedDocIds(messages),
        scopeDocIds: collectAttachedDocIds(messages),
        seedDocIds: latestAttachmentDocIds(messages),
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
    persona: toWirePersona(options.persona),
    soul,
    prompt,
    ...(topic ? { topic } : {}),
    model: options.model,
    device: options.device ?? detectStudioDevice(),
    transcript,
    context,
  }
}

export type RecentStudioTraits = {
  recentStyles?: string[]
  recentMechanics?: string[]
}

/**
 * Collects the art styles and game mechanics of the last six items of a kind
 * so the next artifact deliberately picks something different.
 */
export async function recentStudioTraits(kind: StudioKind): Promise<RecentStudioTraits> {
  // Flashcards are structured cards with no art style or game mechanic to vary.
  if (kind === 'flashcard') return {}
  try {
    const records =
      kind === 'game'
        ? await listGames()
        : kind === 'cheatsheet'
          ? await listCheatSheets()
          : await listVisuals()
    const styles: string[] = []
    const mechanics: string[] = []
    for (const record of records.slice(0, 6)) {
      const meta = record.meta
      if (!meta) continue
      const style = meta.artStyle?.trim().slice(0, 60)
      if (style && !styles.includes(style) && styles.length < 6) styles.push(style)
      const mechanic = meta.mechanic?.trim().slice(0, 60)
      if (mechanic && !mechanics.includes(mechanic) && mechanics.length < 6) {
        mechanics.push(mechanic)
      }
    }
    return {
      ...(styles.length > 0 ? { recentStyles: styles } : {}),
      ...(mechanics.length > 0 ? { recentMechanics: mechanics } : {}),
    }
  } catch {
    return {}
  }
}
