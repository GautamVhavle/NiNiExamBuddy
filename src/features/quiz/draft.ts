// src/features/quiz/draft.ts, local hand-off between the quiz setup dialog and
// the full-screen exam tab. Only a small JSON request (never a file) is kept in
// this browser's localStorage, and it is removed once the paper is generated.
import { LIMITS } from '@shared/limits'
import { toWirePersona } from '@shared/persona-wire'
import { TIERS } from '@shared/tiers'
import type {
  ContextChunk,
  NiniUIMessage,
  PersonaConfig,
  QuizDifficulty,
  QuizQuestionStyle,
  QuizRequestBody,
  TierId,
} from '@shared/types'
import { getDocChunks } from '@/lib/repos/docs'
import type { DocChunk, StudyDoc } from '@/lib/repos/docs'
import { getThread } from '@/lib/repos/threads'
import {
  buildTranscript,
  clampQuizCount,
  collectFocusConcepts,
  lastUserText,
  loadDocContext,
  loadThreadMessages,
  mergeDocContexts,
  QUIZ_CONTEXT_TOKEN_CAP,
} from './quiz-context'
import { selectSoulPayload } from '@/features/memory/select'
import {
  collectAttachedDocIds,
  collectPinnedDocIds,
  latestAttachmentDocIds,
} from '@/features/study/attachment-scope'
import { searchStudyMaterial } from '@/features/study/search'
import { buildThreadScope } from '@/lib/thread-context'
import { useSettings } from '@/stores/settings'
import { copy } from '@/copy'
import { scopedKey } from '@/lib/user-scope'

const DRAFT_PREFIX = 'nini:quiz-draft:'
const DRAFT_TTL_MS = 6 * 60 * 60 * 1000
export const QUIZ_PASS_PERCENT = 50

export type QuizSetupConfig = {
  difficulty: QuizDifficulty
  count: number
  topic: string
  prompt: string
  style: QuizQuestionStyle
  chitsEnabled: boolean
  focusWeak: boolean
}

export type QuizUploadContext = {
  name: string
  chunks: DocChunk[]
  pages?: number
  chars: number
}

export type QuizDraftSource = 'general' | 'chat' | 'doc' | 'concept'

export type QuizLaunchDraft = {
  id: string
  createdAt: number
  request: QuizRequestBody
  ui: { chitsEnabled: boolean; passPercent: number }
}

export type QuizDraftError = { status: 'error'; createdAt: number; message: string }
export type QuizDraftReady = { status: 'ready'; createdAt: number; draft: QuizLaunchDraft }
export type QuizDraftSlot = QuizDraftError | QuizDraftReady

export type BuildQuizDraftOptions = {
  id: string
  source: QuizDraftSource
  config: QuizSetupConfig
  threadId: string
  tier?: TierId
  personaId?: string
  persona: PersonaConfig
  messages?: readonly NiniUIMessage[]
  doc?: StudyDoc | null
  context?: readonly ContextChunk[]
  /** Files extracted in the browser inside the exam dialog (ephemeral, never stored). */
  uploads?: readonly QuizUploadContext[]
  /** Docs hand-picked from Mera Stash via the nested folder browser. */
  stashDocs?: readonly StudyDoc[]
}

function draftKey(id: string): string {
  return scopedKey(`${DRAFT_PREFIX}${id}`)
}

export function writeQuizDraft(id: string, draft: QuizLaunchDraft): boolean {
  try {
    const slot: QuizDraftReady = { status: 'ready', createdAt: Date.now(), draft }
    window.localStorage.setItem(draftKey(id), JSON.stringify(slot))
    return true
  } catch {
    return false
  }
}

export function writeQuizDraftError(id: string, message: string): void {
  try {
    const slot: QuizDraftError = { status: 'error', createdAt: Date.now(), message }
    window.localStorage.setItem(draftKey(id), JSON.stringify(slot))
  } catch {
    // The exam tab has its own timeout fallback if storage is blocked.
  }
}

function looksLikeDraft(value: unknown): value is QuizLaunchDraft {
  if (!value || typeof value !== 'object') return false
  const draft = value as Partial<QuizLaunchDraft>
  if (typeof draft.id !== 'string' || !draft.request || typeof draft.request !== 'object') return false
  const request = draft.request as Partial<QuizRequestBody>
  return (
    typeof request.threadId === 'string' &&
    typeof request.count === 'number' &&
    Array.isArray(request.focusConcepts) &&
    typeof request.transcript === 'string' &&
    Array.isArray(request.context) &&
    !!request.persona &&
    !!request.soul
  )
}

/** Returns null while the opener is still preparing the draft. */
export function readQuizDraftSlot(id: string): QuizDraftSlot | null {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(draftKey(id))
  } catch {
    return { status: 'error', createdAt: Date.now(), message: copyForBlockedStorage() }
  }
  if (raw === null) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { status: 'error', createdAt: Date.now(), message: copyForBrokenDraft() }
    }
    const record = parsed as Record<string, unknown>
    if (record.status === 'error' && typeof record.message === 'string') {
      return {
        status: 'error',
        createdAt: typeof record.createdAt === 'number' ? record.createdAt : Date.now(),
        message: record.message,
      }
    }
    if (record.status === 'ready' && looksLikeDraft(record.draft)) {
      return {
        status: 'ready',
        createdAt: typeof record.createdAt === 'number' ? record.createdAt : Date.now(),
        draft: record.draft,
      }
    }
    return { status: 'error', createdAt: Date.now(), message: copyForBrokenDraft() }
  } catch {
    return { status: 'error', createdAt: Date.now(), message: copyForBrokenDraft() }
  }
}

function copyForBlockedStorage(): string {
  return 'Browser storage band hai, isliye quiz ka draft nahi padh paye. Normal window mein try kar.'
}

function copyForBrokenDraft(): string {
  return 'Quiz draft tut gaya. App pe wapas jaake naya quiz banao.'
}

export function removeQuizDraft(id: string): void {
  try {
    window.localStorage.removeItem(draftKey(id))
  } catch {
    // ignore
  }
}

/** Removes every stored draft key (Settings wipe). */
export function clearQuizDrafts(): void {
  try {
    const keys: string[] = []
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (key?.startsWith(scopedKey(DRAFT_PREFIX))) keys.push(key)
    }
    for (const key of keys) window.localStorage.removeItem(key)
  } catch {
    // ignore blocked storage
  }
}

/** Drops stale drafts (closed tabs, interrupted setups) so localStorage stays tidy. */
export function pruneQuizDrafts(): void {
  try {
    const now = Date.now()
    const stale: string[] = []
    const prefix = scopedKey(DRAFT_PREFIX)
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (!key || !key.startsWith(prefix)) continue
      try {
        const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? '')
        const createdAt =
          parsed && typeof parsed === 'object' && 'createdAt' in parsed
            ? (parsed as { createdAt?: unknown }).createdAt
            : undefined
        if (typeof createdAt !== 'number' || now - createdAt > DRAFT_TTL_MS) stale.push(key)
      } catch {
        stale.push(key)
      }
    }
    for (const key of stale) window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export async function buildQuizLaunchDraft(options: BuildQuizDraftOptions): Promise<QuizLaunchDraft> {
  const { id, source, config, threadId, persona } = options
  const thread = await getThread(threadId)
  const settings = useSettings.getState()
  const tier = options.tier ?? thread?.tier ?? settings.defaultTier
  const messages =
    source === 'chat'
      ? await loadThreadMessages(threadId, options.messages)
      : options.messages !== undefined
        ? [...options.messages]
        : []
  const topicValue = config.topic.trim().slice(0, LIMITS.quizTopicChars)
  const promptValue = config.prompt.trim().slice(0, LIMITS.quizPromptChars)
  const focusConcepts = config.focusWeak
    ? await collectFocusConcepts(threadId, thread, messages)
    : []
  const soulQuery =
    topicValue || promptValue || lastUserText(messages) || focusConcepts.join(' ') || 'quiz'
  // Chat quizzes stay scoped to this chat; general/doc/concept quizzes carry
  // only their own topic/prompt and explicit focus concepts.
  const scope = buildThreadScope({
    ...(source === 'chat' ? { threadId } : {}),
    messages: source === 'chat' ? messages : [],
    ...(source === 'chat' && thread?.memory ? { memory: thread.memory } : {}),
    concepts: focusConcepts,
    extraText: [topicValue, promptValue].filter((value) => value.length > 0).join('\n'),
  })
  const soul = await selectSoulPayload({
    query: soulQuery,
    budget: TIERS[tier].budgets.soulTokens,
    scope,
  })
  const tokenBudget = Math.min(TIERS[tier].budgets.contextTokens, QUIZ_CONTEXT_TOKEN_CAP)
  let context: ContextChunk[] = []
  const fileSources: { name: string; chunks: DocChunk[] }[] = []
  for (const upload of options.uploads ?? []) {
    fileSources.push({ name: upload.name, chunks: upload.chunks })
  }
  for (const stashDoc of options.stashDocs ?? []) {
    const chunks = await getDocChunks(stashDoc.id)
    fileSources.push({ name: stashDoc.name, chunks })
  }
  if (fileSources.length > 0) {
    context = mergeDocContexts(fileSources, tokenBudget)
  } else if (options.context) {
    context = [...options.context]
  } else if (options.doc) {
    context = await loadDocContext(options.doc, tokenBudget)
  } else if (source === 'chat') {
    const latestText = lastUserText(messages)
    const query =
      topicValue ||
      promptValue ||
      focusConcepts.join(' ') ||
      (latestText === copy.attachments.docOnlyPrompt ? '' : latestText)
    // An empty chat with no topic/prompt falls through to `chatContextEmptyHint`
    // instead of seeding from folder-wide notes.
    if (messages.length > 0 || topicValue.length > 0 || promptValue.length > 0) {
      context = await searchStudyMaterial({
        threadId,
        notebookId: thread?.notebookId ?? null,
        query,
        pinnedDocIds: collectPinnedDocIds(messages),
        scopeDocIds: collectAttachedDocIds(messages),
        seedDocIds: latestAttachmentDocIds(messages),
        tokenBudget,
      })
    }
  }
  if (
    source === 'general' &&
    context.length === 0 &&
    !topicValue &&
    !promptValue
  ) {
    throw new Error(copy.quiz.needSource)
  }
  if (
    source === 'chat' &&
    !buildTranscript(messages) &&
    focusConcepts.length === 0 &&
    context.length === 0 &&
    !topicValue &&
    !promptValue
  ) {
    throw new Error(copy.quiz.chatContextEmptyHint)
  }

  const request: QuizRequestBody = {
    threadId,
    tier,
    persona: toWirePersona(persona),
    soul,
    difficulty: config.difficulty,
    count: clampQuizCount(config.count),
    focusConcepts,
    transcript: source === 'chat' ? buildTranscript(messages) : '',
    context,
    ...(topicValue ? { topic: topicValue } : {}),
    ...(promptValue ? { prompt: promptValue } : {}),
    style: config.style,
  }
  return {
    id,
    createdAt: Date.now(),
    request,
    ui: {
      chitsEnabled: config.chitsEnabled,
      passPercent: QUIZ_PASS_PERCENT,
    },
  }
}
