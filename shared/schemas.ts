// shared/schemas.ts, zod contracts at the API boundary (all caps derived from shared/limits.ts)
import { z } from 'zod'
import { isAllowedAvatarValue, MAX_AVATAR_DATA_URL_CHARS } from './avatar.ts'
import { ASSISTANT_TEXT_MAX, CONTEXT_MAX_CHUNKS, LIMITS } from './limits.ts'
import { BUILT_IN_PERSONAS } from './personas.ts'
import type { NiniUIMessage } from './types.ts'
import { VOICE_IDS } from './voices.ts'

// Strict CSP blocks `new Function`. Zod's JIT probe reports a CSP violation
// even when it falls back, and lazily split chunks can load a separate module
// instance, so configure the interpreter here as well (browser only).
if (typeof window !== 'undefined') z.config({ jitless: true })

// Caps that LIMITS does not name directly; values come from docs/ai-engineering.md.
const ID_MAX = 128 // opaque nanoid / slug ids
const ID_PATTERN = /^[A-Za-z0-9_-]+$/ // no whitespace/newlines: ids reach headers and logs
const IdSchema = z.string().min(1).max(ID_MAX).regex(ID_PATTERN, 'Invalid id format.')
const PART_TYPE_MAX = 64 // AI SDK part type tags (`text`, `data-threadMemory`, tool-…)
const EMOJI_MAX = 32 // ZWJ emoji sequences
const REF_MAX = 16 // citation refs: 'S1'…
const DOC_NAME_MAX = 255 // file names
const MEMORY_OPS_ADD_MAX = 3 // §6.3, ≤ 3 adds
const SOUL_STRUGGLES_MAX = 5 // §6.4, up to 5 shaky concepts
const THREAD_MEMORY_SUMMARY_MAX = 2_500 // §5, summary ≤ 250 words
const THREAD_MEMORY_LIST_MAX = 8 // §5, each list ≤ 8 items × ≤ 80 chars
const THREAD_MEMORY_ITEM_MAX = 80 // §5

// Caps derived from LIMITS / TIERS / built-in data.
const SOUL_LIST_ITEM_MAX = LIMITS.soul.examGoal
const TITLE_MAX = LIMITS.persona.tagline
const OPTION_TEXT_MAX = LIMITS.memory.text * 2 // options, nudge, whyWrong
const QUIZ_TEXT_MAX = LIMITS.chunkChars // prompt, explanation
const MAX_MESSAGE_PARTS = LIMITS.windowMaxMessages * 2
const MAX_MESSAGES = LIMITS.windowMaxMessages * 10 // old clients may send more; server fitToBudget trims
const CONTEXT_CHUNK_TEXT_MAX = LIMITS.chunkChars * 4 // merged adjacent chunks (§7)
// Assistant replies can be long, but still bounded (ASSISTANT_TEXT_MAX); user text uses LIMITS.userTextChars.
const IMAGE_DATA_URL_MAX_CHARS = Math.ceil(LIMITS.imageMaxBytes * 1.4) + 1024 // base64 expansion
const ALLOWED_IMAGE_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
const IMAGE_DATA_URL_PATTERN = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/
const OTHER_PART_MAX_CHARS = ASSISTANT_TEXT_MAX
const MESSAGE_ROLES = ['user', 'assistant', 'system'] as const
// One built-in catchphrase (NiNi, §10.3) is 65 chars, so the cap must accept the built-ins verbatim.
const CATCHPHRASE_MAX = Math.max(
  LIMITS.persona.catchphrase,
  ...BUILT_IN_PERSONAS.flatMap((persona) => persona.catchphrases.map((phrase) => phrase.length)),
)

const TIER_IDS = ['chhota', 'medium', 'bada', 'xl', 'baahubali'] as const
const CHAT_INTENTS = ['chat', 're-explain', 'eli5', 'example', 'welcome'] as const
const TEACHING_STYLES = ['analogies', 'step-by-step', 'story', 'exam-hacks'] as const
const HINGLISH_MIXES = ['hindi-heavy', 'balanced', 'english-heavy'] as const
const STUDY_STAGES = [
  'class-6-8',
  'class-9-10',
  'class-11-12-science',
  'class-11-12-commerce',
  'class-11-12-arts',
  'jee',
  'neet',
  'college',
  'govt-exams',
  'other-exam',
  'working',
  'curious',
] as const
const ADDRESS_AS = ['bhai', 'behen', 'dost', 'naam'] as const
const MEMORY_KINDS = ['preference', 'struggle', 'strength', 'goal', 'interest', 'fact'] as const
const LEARN_SCOPES = ['global', 'folder', 'thread'] as const
const QUIZ_DIFFICULTIES = ['aasan', 'theek-thaak', 'dimaag-hila-de'] as const

const LevelZeroToFiveSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
])
const AccentSchema = z.union([z.literal(0), z.literal(1), z.literal(2)])
const MemoryKindSchema = z.enum(MEMORY_KINDS)

export const PersonaConfigSchema = z.object({
  id: IdSchema,
  name: z.string().min(1).max(LIMITS.persona.name),
  emoji: z.string().min(1).max(EMOJI_MAX),
  avatar: z
    .string()
    .max(MAX_AVATAR_DATA_URL_CHARS)
    .refine(isAllowedAvatarValue, {
      message: 'Avatar must be a raster data URL, pixel sprite or preset path.',
    })
    .optional(),
  tagline: z.string().max(LIMITS.persona.tagline),
  soul: z.string().max(LIMITS.persona.soul),
  sarcasm: LevelZeroToFiveSchema,
  style: z.enum(TEACHING_STYLES),
  analogyWorlds: z
    .array(z.string().min(1).max(LIMITS.persona.analogyWorld))
    .max(LIMITS.persona.analogyWorlds),
  catchphrases: z.array(z.string().min(1).max(CATCHPHRASE_MAX)).max(LIMITS.persona.catchphrases),
  greeting: z.string().max(LIMITS.persona.greeting),
  accent: AccentSchema,
  voiceId: z.enum(VOICE_IDS).optional(),
  builtIn: z.boolean(),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
})

export const SoulSchema = z.object({
  name: z.string().trim().min(1).max(LIMITS.soul.name),
  addressAs: z.enum(ADDRESS_AS),
  stage: z.enum(STUDY_STAGES),
  examGoal: z.string().max(LIMITS.soul.examGoal).optional(),
  examDate: z.string().max(LIMITS.soul.examGoal).optional(),
  strongSubjects: z
    .array(z.string().min(1).max(SOUL_LIST_ITEM_MAX))
    .max(LIMITS.soul.listItems),
  scarySubjects: z
    .array(z.string().min(1).max(SOUL_LIST_ITEM_MAX))
    .max(LIMITS.soul.listItems),
  interests: z.array(z.string().min(1).max(SOUL_LIST_ITEM_MAX)).max(LIMITS.soul.listItems),
  learnStyle: z.enum(TEACHING_STYLES),
  hinglish: z.enum(HINGLISH_MIXES),
  roastLevel: LevelZeroToFiveSchema,
  updatedAt: z.number(),
})

const SoulMemorySchema = z.object({
  id: z.string().min(1).max(ID_MAX),
  text: z.string().min(1).max(LIMITS.memory.text),
  kind: MemoryKindSchema,
})

export const SoulPayloadSchema = z.object({
  profile: SoulSchema.nullable(),
  memories: z.array(SoulMemorySchema).max(LIMITS.memory.maxItems),
  struggles: z.array(z.string().min(1).max(SOUL_LIST_ITEM_MAX)).max(SOUL_STRUGGLES_MAX),
})

export const SelfLearnNoteSchema = z.object({
  text: z.string().min(1).max(LIMITS.learn.text),
  kind: MemoryKindSchema,
  scope: z.enum(LEARN_SCOPES),
})

export const SelfLearnPayloadSchema = z.object({
  notes: z.array(SelfLearnNoteSchema).max(LIMITS.learn.maxPayload),
})

export const MemoryOpsSchema = z.object({
  add: z
    .array(
      z.object({
        text: z.string().min(1).max(LIMITS.memory.text),
        kind: MemoryKindSchema,
      }),
    )
    .max(MEMORY_OPS_ADD_MAX),
  update: z
    .array(
      z.object({
        id: z.string().min(1).max(ID_MAX),
        text: z.string().min(1).max(LIMITS.memory.text),
      }),
    )
    .max(LIMITS.memory.maxItems),
  remove: z.array(z.string().min(1).max(ID_MAX)).max(LIMITS.memory.maxItems),
})

export const ThreadMemorySchema = z.object({
  summary: z.string().max(THREAD_MEMORY_SUMMARY_MAX),
  concepts: z.array(z.string().min(1).max(THREAD_MEMORY_ITEM_MAX)).max(THREAD_MEMORY_LIST_MAX),
  struggles: z.array(z.string().min(1).max(THREAD_MEMORY_ITEM_MAX)).max(THREAD_MEMORY_LIST_MAX),
  openLoops: z.array(z.string().min(1).max(THREAD_MEMORY_ITEM_MAX)).max(THREAD_MEMORY_LIST_MAX),
  upToMessageId: z.string().min(1).max(ID_MAX),
})

export const ContextChunkSchema = z.object({
  ref: z.string().min(1).max(REF_MAX),
  docName: z.string().min(1).max(DOC_NAME_MAX),
  locator: z.string().max(LIMITS.memory.text).optional(),
  text: z.string().min(1).max(CONTEXT_CHUNK_TEXT_MAX),
})

/** True when an image part's mediaType is one of the vision-safe types accepted at the boundary. */
export function isAllowedImageMediaType(mediaType: string): boolean {
  return (ALLOWED_IMAGE_MEDIA_TYPES as readonly string[]).includes(mediaType)
}

/** True when a file URL is a bounded inline base64 image data URL (never http/file/blob URLs). */
export function isAllowedImageDataUrl(url: string): boolean {
  return url.length <= IMAGE_DATA_URL_MAX_CHARS && IMAGE_DATA_URL_PATTERN.test(url)
}

// Consumed part types (text, file) are validated strictly: caps on text, inline image data URLs
// only, bounded file parts. Other AI SDK part types (reasoning, step-start, source-document,
// data-*, dynamic-tool…) stay loosely accepted with bounded serialized size.
const TextPartSchema = z.looseObject({
  type: z.literal('text'),
  text: z.string().max(ASSISTANT_TEXT_MAX),
})

const FilePartSchema = z.looseObject({
  type: z.literal('file'),
  mediaType: z.enum(ALLOWED_IMAGE_MEDIA_TYPES),
  url: z
    .string()
    .min(1)
    .max(IMAGE_DATA_URL_MAX_CHARS)
    .regex(IMAGE_DATA_URL_PATTERN, 'Image url must be an inline base64 image data URL.'),
  filename: z.string().max(DOC_NAME_MAX).optional(),
})

function serializedLength(value: unknown): number {
  try {
    return JSON.stringify(value)?.length ?? 0
  } catch {
    return Number.POSITIVE_INFINITY
  }
}

const OtherPartSchema = z
  .looseObject({
    type: z.string().min(1).max(PART_TYPE_MAX),
  })
  .refine((part) => part.type !== 'text' && part.type !== 'file', {
    message: 'Text and file parts must match their validated shape.',
  })
  .refine((part) => serializedLength(part) <= OTHER_PART_MAX_CHARS, {
    message: `Message part exceeds ${OTHER_PART_MAX_CHARS} characters.`,
  })

const MessagePartSchema = z.union([TextPartSchema, FilePartSchema, OtherPartSchema])

function partTextLength(part: unknown): number {
  if (typeof part !== 'object' || part === null) return 0
  const record = part as { type?: unknown; text?: unknown }
  if (record.type !== 'text' || typeof record.text !== 'string') return 0
  return record.text.length
}

function imageFilePartCount(parts: readonly unknown[]): number {
  let count = 0
  for (const part of parts) {
    if (typeof part === 'object' && part !== null && (part as { type?: unknown }).type === 'file') {
      count += 1
    }
  }
  return count
}

const ChatMessageSchema = z
  .looseObject({
    id: z.string().min(1).max(ID_MAX),
    role: z.enum(MESSAGE_ROLES),
    parts: z.array(MessagePartSchema).max(MAX_MESSAGE_PARTS),
  })
  .superRefine((message, ctx) => {
    const maxText = message.role === 'assistant' ? ASSISTANT_TEXT_MAX : LIMITS.userTextChars
    let totalText = 0
    for (const part of message.parts) totalText += partTextLength(part)
    if (totalText > maxText) {
      ctx.addIssue({
        code: 'custom',
        path: ['parts'],
        message: `Message text exceeds ${maxText} characters.`,
      })
    }
    if (imageFilePartCount(message.parts) > LIMITS.imagesPerMessage) {
      ctx.addIssue({
        code: 'custom',
        path: ['parts'],
        message: `At most ${LIMITS.imagesPerMessage} image parts are allowed per message.`,
      })
    }
  })
  .transform((message): NiniUIMessage => message as unknown as NiniUIMessage)

export const ChatRequestSchema = z.object({
  id: IdSchema,
  messages: z.array(ChatMessageSchema).min(1).max(MAX_MESSAGES),
  tier: z.enum(TIER_IDS),
  persona: PersonaConfigSchema,
  soul: SoulPayloadSchema,
  intent: z.enum(CHAT_INTENTS),
  folderBrief: z.string().max(LIMITS.folderBriefChars).optional(),
  selfLearn: SelfLearnPayloadSchema.optional(),
  learnFolderName: z.string().max(LIMITS.soul.name).optional(),
  threadMemory: ThreadMemorySchema.optional(),
  compact: z.array(ChatMessageSchema).max(LIMITS.compactMaxMessages).optional(),
  context: z.array(ContextChunkSchema).max(CONTEXT_MAX_CHUNKS),
  memoryIndex: z.array(SoulMemorySchema).max(LIMITS.memory.maxItems).optional(),
  notesInScope: z.boolean().optional(),
  wantTitle: z.boolean(),
  wantMemoryOps: z.boolean(),
  wantLearnProbe: z.boolean().optional(),
  wantMeme: z.boolean().optional(),
})

export const QuizRequestSchema = z.object({
  threadId: IdSchema,
  tier: z.enum(TIER_IDS),
  persona: PersonaConfigSchema,
  soul: SoulPayloadSchema,
  difficulty: z.enum(QUIZ_DIFFICULTIES),
  count: z.number().int().min(LIMITS.quizCount.min).max(LIMITS.quizCount.max),
  topic: z.string().max(LIMITS.memory.text).optional(),
  prompt: z.string().max(LIMITS.quizPromptChars).optional(),
  style: z.enum(['balanced', 'concept', 'numerical']).optional(),
  focusConcepts: z
    .array(z.string().min(1).max(SOUL_LIST_ITEM_MAX))
    .max(LIMITS.soul.listItems),
  transcript: z.string().max(LIMITS.transcriptChars),
  context: z.array(ContextChunkSchema).max(CONTEXT_MAX_CHUNKS),
})

const QuizDraftOptionSchema = z.object({
  text: z.string().min(1).max(OPTION_TEXT_MAX),
  correct: z.boolean(),
  whyWrong: z.string().max(OPTION_TEXT_MAX).optional(),
})

// Review Focus 5: a malformed draft with 0 or 2+ correct options must fail validation so the
// quiz route can regenerate once (Task 9.1). The refinement stays inside the object schema so
// `withStructuredOutput`'s JSON-schema conversion still works.
const QuizDraftQuestionSchema = z
  .object({
    concept: z.string().min(1).max(LIMITS.soul.examGoal),
    prompt: z.string().min(1).max(QUIZ_TEXT_MAX),
    options: z.array(QuizDraftOptionSchema).length(4),
    nudge: z.string().min(1).max(OPTION_TEXT_MAX),
    explanation: z.string().min(1).max(QUIZ_TEXT_MAX),
  })
  .superRefine((question, ctx) => {
    const correctCount = question.options.filter((option) => option.correct).length
    if (correctCount !== 1) {
      ctx.addIssue({
        code: 'custom',
        message: 'Exactly one option must be correct.',
        path: ['options'],
      })
    }
  })

export const QuizDraftSchema = z.object({
  title: z.string().trim().min(1).max(TITLE_MAX),
  topic: z.string().trim().min(1).max(LIMITS.memory.text),
  questions: z
    .array(QuizDraftQuestionSchema)
    .min(LIMITS.quizCount.min)
    .max(LIMITS.quizCount.max),
})

export const TitleSchema = z.object({
  title: z.string().trim().min(1).max(TITLE_MAX),
})

const DigestConceptSchema = z.object({
  name: z.string().trim().min(1).max(LIMITS.soul.examGoal),
  subject: z.string().max(LIMITS.soul.examGoal).optional(),
})

export const DigestSchema = z.object({
  concept: DigestConceptSchema.nullable(),
})

// ---------------------------------------------------------------------------
// Studio generators (mini game, cheat sheet, one-page visualisation)
// ---------------------------------------------------------------------------

export const StudioDeviceInfoSchema = z.object({
  formFactor: z.enum(['mobile', 'tablet', 'desktop']),
  width: z.number().int().min(0).max(10_000),
  height: z.number().int().min(0).max(10_000),
  touch: z.boolean(),
  orientation: z.enum(['portrait', 'landscape']),
})

export const StudioBaseRequestSchema = z.object({
  threadId: IdSchema,
  tier: z.enum(TIER_IDS),
  persona: PersonaConfigSchema,
  soul: SoulPayloadSchema,
  prompt: z.string().trim().min(1).max(LIMITS.studioPromptChars),
  topic: z.string().max(LIMITS.memory.text).optional(),
  model: z.enum(['auto', 'fast', 'pro']),
  device: StudioDeviceInfoSchema,
  transcript: z.string().max(LIMITS.transcriptChars),
  context: z.array(ContextChunkSchema).max(CONTEXT_MAX_CHUNKS),
})

// ---------------------------------------------------------------------------
// Studio HTML artifacts (plan: docs/plans/2026-12-16-studio-generative-ui.md)
// ---------------------------------------------------------------------------

const StudioArtifactKindSchema = z.enum(['game', 'cheatsheet', 'visual'])
const StudioVisualModeSchema = z.enum(['nini', 'professional'])
const StudioRecentListSchema = z.array(z.string().trim().min(1).max(60)).max(6)

export const StudioRequestSchema = StudioBaseRequestSchema.extend({
  kind: StudioArtifactKindSchema,
  /** Visual only: playful NiNi or clean professional poster. */
  mode: StudioVisualModeSchema.optional(),
  /** Last few art styles / mechanics so consecutive items look different. */
  recentStyles: StudioRecentListSchema.optional(),
  recentMechanics: StudioRecentListSchema.optional(),
})

export const StudioReviseRequestSchema = StudioBaseRequestSchema.extend({
  kind: StudioArtifactKindSchema,
  mode: StudioVisualModeSchema.optional(),
  // Accepts legacy template games too (up to gameHtmlMaxChars).
  previousHtml: z.string().min(1).max(LIMITS.gameHtmlMaxChars),
  title: z.string().trim().min(1).max(TITLE_MAX),
})

export const StudioRepairRequestSchema = StudioBaseRequestSchema.extend({
  kind: StudioArtifactKindSchema,
  mode: StudioVisualModeSchema.optional(),
  html: z.string().min(1).max(LIMITS.studioHtmlMaxChars),
  errors: z.array(z.string().trim().min(1).max(300)).min(1).max(8),
})

// ---------------------------------------------------------------------------
// Flashcards (plan: docs/plans/2026-12-17-flashcards-tool.md)
// ---------------------------------------------------------------------------

export const FlashcardRequestSchema = StudioBaseRequestSchema

export const FlashcardCardSchema = z.object({
  question: z.string().trim().min(1).max(LIMITS.flashcardQuestionChars),
  answer: z.string().trim().min(1).max(LIMITS.flashcardAnswerChars),
  hint: z.string().trim().min(1).max(LIMITS.flashcardHintChars).optional(),
  tag: z.string().trim().min(1).max(LIMITS.flashcardTagChars).optional(),
})

/** Validated deck shape; also the model output contract for /api/studio/flashcards. */
export const FlashcardDeckDataSchema = z.object({
  title: z.string().trim().min(1).max(LIMITS.flashcardTitleChars),
  topic: z.string().trim().min(1).max(LIMITS.flashcardTopicChars),
  description: z.string().trim().min(1).max(LIMITS.flashcardDescriptionChars),
  cards: z
    .array(FlashcardCardSchema)
    .min(LIMITS.flashcardCount.min)
    .max(LIMITS.flashcardCount.max),
})

// ---------------------------------------------------------------------------
// Character voices: POST /api/voice { text, voiceId }
// ---------------------------------------------------------------------------

export const VoiceIdSchema = z.enum(VOICE_IDS)

export const VoiceRequestSchema = z.object({
  text: z.string().trim().min(1).max(LIMITS.voice.textMax),
  voiceId: VoiceIdSchema,
})
