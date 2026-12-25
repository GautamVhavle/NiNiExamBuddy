// shared/limits.ts
import { TIERS } from './tiers.ts'

export const LIMITS = {
  userTextChars: 8000,
  imagesPerMessage: 4,
  imageMaxEdgePx: 1600,
  imageMaxBytes: 1_500_000,
  docMaxBytes: 15_000_000,
  docMaxChars: 400_000,
  chunkChars: 1200,
  chunkOverlap: 200,
  requestMaxBytes: 3_800_000,
  windowMaxMessages: 40,
  compactMaxMessages: 30,
  persona: {
    name: 40,
    tagline: 80,
    soul: 800,
    catchphrase: 60,
    catchphrases: 3,
    greeting: 140,
    analogyWorld: 30,
    analogyWorlds: 4,
    avatarBytes: 200_000,
  },
  soul: { name: 30, examGoal: 60, listItems: 8 },
  /** Character voices (ElevenLabs, server-only key). */
  voice: {
    textMax: 2800,
    requestMaxBytes: 16_000,
    timeoutMs: 60_000,
    /** Abort a silent upstream audio stream after this long without bytes. */
    streamIdleTimeoutMs: 30_000,
    /** Hard cap on one generated MP3 response (well above a 2,800-char clip). */
    maxAudioBytes: 8_000_000,
    cacheMaxClips: 48,
    cacheMaxBytes: 32_000_000,
  },
  /** Optional folder brief (Notebook.brief) shown in the system prompt. */
  folderBriefChars: 600,
  memory: { text: 120, maxItems: 60 },
  /** Self-learning notes (docs/ai-engineering §6.6): scoped teaching preferences. */
  learn: {
    text: 140,
    maxItems: 60,
    maxPayload: 10,
    maxGlobalNotes: 2,
    maxFolderNotes: 3,
    maxThreadNotes: 3,
    maxProbesPerThread: 4,
    questionChars: 120,
    optionLabelChars: 60,
    optionInsightChars: 140,
    optionCount: { min: 2, max: 4 },
    cooldownMs: 20 * 60 * 1000,
    probeGapTurns: 4,
  },
  quizCount: { min: 3, max: 10, default: 5 },
  quizPromptChars: 200,
  quizTopicChars: 60,
  transcriptChars: 12_000,
  studioPromptChars: 320,
  studioTopicChars: 80,
  studioContextTokens: 5_000,
  studioTextItemChars: 240,
  gameHtmlMaxChars: 80_000,
  gameExplanationChars: 5_000,
  /** Studio HTML artifacts (games, cheat sheets, visualisations): raw document budget. */
  studioHtmlMaxChars: 60_000,
  studioHtmlMinChars: 2_000,
  /** Flashcards tool (structured flip-card decks, plan: docs/plans/2026-12-17-flashcards-tool.md). */
  flashcardCount: { min: 4, max: 12, default: 8 },
  flashcardTitleChars: 60,
  flashcardTopicChars: 120,
  flashcardDescriptionChars: 220,
  flashcardQuestionChars: 240,
  flashcardAnswerChars: 600,
  flashcardHintChars: 180,
  flashcardTagChars: 24,
  cheatSheetPointsMax: 6,
  cheatSheetSectionsMax: 6,
} as const

/**
 * Max study-material chunks in one request (derived from the largest tier's
 * context budget). Shared by the zod request schemas and client retrieval so
 * the client can never build a `context` array the server rejects.
 */
export const CONTEXT_MAX_CHUNKS =
  Math.ceil((TIERS.baahubali.budgets.contextTokens * 3.5) / LIMITS.chunkChars) * 2

/**
 * Max characters of assistant message text accepted at the API boundary.
 * Shared by the zod schemas, server context trimming and the client history
 * cap so the client can never send a schema-invalid assistant message.
 */
export const ASSISTANT_TEXT_MAX = 64_000
