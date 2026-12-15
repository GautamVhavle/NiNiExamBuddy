// shared/schemas.ts — zod contracts at the API boundary (all caps derived from shared/limits.ts)
import { z } from 'zod'
import { CONTEXT_MAX_CHUNKS, LIMITS } from './limits.ts'
import { BUILT_IN_PERSONAS } from './personas.ts'
import type { NiniUIMessage } from './types.ts'

// Caps that LIMITS does not name directly; values come from docs/ai-engineering.md.
const ID_MAX = 128 // opaque nanoid / slug ids
const PART_TYPE_MAX = 64 // AI SDK part type tags (`text`, `data-threadMemory`, tool-…)
const EMOJI_MAX = 32 // ZWJ emoji sequences
const REF_MAX = 16 // citation refs: 'S1'…
const DOC_NAME_MAX = 255 // file names
const SUGGESTION_MAX = 70 // §10.4 — ≤ 70 chars each
const MEMORY_OPS_ADD_MAX = 3 // §6.3 — ≤ 3 adds
const SOUL_STRUGGLES_MAX = 5 // §6.4 — up to 5 shaky concepts
const THREAD_MEMORY_SUMMARY_MAX = 2_500 // §5 — summary ≤ 250 words
const THREAD_MEMORY_LIST_MAX = 8 // §5 — each list ≤ 8 items × ≤ 80 chars
const THREAD_MEMORY_ITEM_MAX = 80 // §5

// Caps derived from LIMITS / TIERS / built-in data.
const SOUL_LIST_ITEM_MAX = LIMITS.soul.examGoal
const TITLE_MAX = LIMITS.persona.tagline
const OPTION_TEXT_MAX = LIMITS.memory.text * 2 // options, nudge, whyWrong
const QUIZ_TEXT_MAX = LIMITS.chunkChars // prompt, explanation
const AVATAR_MAX_CHARS = Math.ceil(LIMITS.persona.avatarBytes / 3) * 4 + 64 // base64 data URL
const MAX_MESSAGE_PARTS = LIMITS.windowMaxMessages * 2
const MAX_MESSAGES = LIMITS.windowMaxMessages * 10 // old clients may send more; server fitToBudget trims
const CONTEXT_CHUNK_TEXT_MAX = LIMITS.chunkChars * 4 // merged adjacent chunks (§7)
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
  'curious',
] as const
const ADDRESS_AS = ['bhai', 'behen', 'dost', 'naam'] as const
const MEMORY_KINDS = ['preference', 'struggle', 'strength', 'goal', 'interest', 'fact'] as const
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
  id: z.string().min(1).max(ID_MAX),
  name: z.string().min(1).max(LIMITS.persona.name),
  emoji: z.string().min(1).max(EMOJI_MAX),
  avatar: z.string().max(AVATAR_MAX_CHARS).optional(),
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

// Messages are validated loosely: AI SDK UIMessage shapes carry metadata and data-* parts we
// never need to re-validate here. `parts` is capped; each part only needs a non-empty `type`.
const MessagePartSchema = z.looseObject({
  type: z.string().min(1).max(PART_TYPE_MAX),
})

const ChatMessageSchema = z
  .looseObject({
    id: z.string().min(1).max(ID_MAX),
    role: z.enum(['user', 'assistant', 'system']),
    parts: z.array(MessagePartSchema).max(MAX_MESSAGE_PARTS),
  })
  .transform((message): NiniUIMessage => message as unknown as NiniUIMessage)

export const ChatRequestSchema = z.object({
  id: z.string().min(1).max(ID_MAX),
  messages: z.array(ChatMessageSchema).min(1).max(MAX_MESSAGES),
  tier: z.enum(TIER_IDS),
  persona: PersonaConfigSchema,
  soul: SoulPayloadSchema,
  intent: z.enum(CHAT_INTENTS),
  threadMemory: ThreadMemorySchema.optional(),
  compact: z.array(ChatMessageSchema).max(LIMITS.compactMaxMessages).optional(),
  context: z.array(ContextChunkSchema).max(CONTEXT_MAX_CHUNKS),
  notesInScope: z.boolean().optional(),
  wantTitle: z.boolean(),
  wantMemoryOps: z.boolean(),
})

export const QuizRequestSchema = z.object({
  threadId: z.string().min(1).max(ID_MAX),
  tier: z.enum(TIER_IDS),
  persona: PersonaConfigSchema,
  soul: SoulPayloadSchema,
  difficulty: z.enum(QUIZ_DIFFICULTIES),
  count: z.number().int().min(LIMITS.quizCount.min).max(LIMITS.quizCount.max),
  topic: z.string().max(LIMITS.memory.text).optional(),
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

const DigestSuggestionSchema = z.string().trim().min(1).max(SUGGESTION_MAX)

const DigestConceptSchema = z.object({
  name: z.string().trim().min(1).max(LIMITS.soul.examGoal),
  subject: z.string().max(LIMITS.soul.examGoal).optional(),
})

export const DigestSchema = z.object({
  suggestions: z.tuple([DigestSuggestionSchema, DigestSuggestionSchema, DigestSuggestionSchema]),
  concept: DigestConceptSchema.nullable(),
})
