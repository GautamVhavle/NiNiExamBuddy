// shared/types.ts
import type { UIMessage } from 'ai'
import type { VoiceId } from './voices.ts'

export type TierId = 'chhota' | 'medium' | 'bada' | 'xl' | 'baahubali'
/** Abstract model speed/quality choice for studio generators; provider ids stay server-side. */
export type StudioModelChoice = 'auto' | 'fast' | 'pro'
export type ThemeId = 'rough-copy' | 'raat-2-baje' | 'chalk-duster' | 'bubblegum' | 'mango-lassi' | 'diwali-dhamaka'
export type ChatIntent = 'chat' | 're-explain' | 'eli5' | 'example' | 'welcome'
export type Feedback = 'got-it' | 'simpler' | 'lost'
export type HinglishMix = 'hindi-heavy' | 'balanced' | 'english-heavy'
export type TeachingStyle = 'analogies' | 'step-by-step' | 'story' | 'exam-hacks'

export type PersonaConfig = {
  id: string
  name: string
  emoji: string
  avatar?: string
  tagline: string
  soul: string
  sarcasm: 0 | 1 | 2 | 3 | 4 | 5
  style: TeachingStyle
  analogyWorlds: string[]
  catchphrases: string[]
  greeting: string
  accent: 0 | 1 | 2
  /** Optional ElevenLabs voice preset; built-ins resolve through shared/voices. */
  voiceId?: VoiceId
  builtIn: boolean
  createdAt?: number
  updatedAt?: number
}

export type StudyStage =
  | 'class-6-8'
  | 'class-9-10'
  | 'class-11-12-science'
  | 'class-11-12-commerce'
  | 'class-11-12-arts'
  | 'jee'
  | 'neet'
  | 'college'
  | 'govt-exams'
  | 'other-exam'
  | 'working'
  | 'curious'

export type Soul = {
  name: string
  addressAs: 'bhai' | 'behen' | 'dost' | 'naam'
  stage: StudyStage
  examGoal?: string
  examDate?: string
  strongSubjects: string[]
  scarySubjects: string[]
  interests: string[]
  learnStyle: TeachingStyle
  hinglish: HinglishMix
  roastLevel: 0 | 1 | 2 | 3 | 4 | 5
  updatedAt: number
}

export type MemoryKind = 'preference' | 'struggle' | 'strength' | 'goal' | 'interest' | 'fact'

export type MemoryItem = {
  id: string
  text: string
  kind: MemoryKind
  source: 'onboarding' | 'chat' | 'quiz' | 'user'
  pinned: boolean
  createdAt: number
  updatedAt: number
  lastUsedAt?: number
}

export type SoulPayload = {
  profile: Soul | null
  memories: Pick<MemoryItem, 'id' | 'text' | 'kind'>[]
  struggles: string[]
}

export type MemoryOps = {
  add: { text: string; kind: MemoryKind }[]
  update: { id: string; text: string }[]
  remove: string[]
}

/** Self-learning notes (docs/ai-engineering §6.6): scoped teaching preferences. */
export type LearnScope = 'global' | 'folder' | 'thread'

export type LearnSource = 'probe' | 'user'

export type LearnNote = {
  id: string
  text: string
  kind: MemoryKind
  scope: LearnScope
  /** notebookId when scope is `folder`, threadId when `thread`; absent for `global`. */
  scopeId?: string
  source: LearnSource
  pinned: boolean
  createdAt: number
  updatedAt: number
  lastUsedAt?: number
}

/** One self-learning note as sent in a chat request (no ids needed in the prompt). */
export type SelfLearnNote = {
  text: string
  kind: MemoryKind
  scope: LearnScope
}

export type SelfLearnPayload = {
  notes: SelfLearnNote[]
}

/** One tappable answer to a self-learning probe; picking it saves `insight`. */
export type LearnProbeOption = {
  id: string
  label: string
  insight: string
}

/** Occasional side-call question about how the learner likes to learn. */
export type LearnProbe = {
  question: string
  options: LearnProbeOption[]
  scope: LearnScope
  kind: MemoryKind
}

/**
 * Result of applying a `MemoryOps` batch on the client (Task 7.4). The first
 * three fields are the public contract; `previous` carries the snapshots
 * needed by `undoMemoryOps` (previous values of updated items and any items
 * evicted by the 60-item cap). Persisted on the assistant turn as the
 * client-only `data-memoryChip` part so *Bhool ja* survives a reload.
 */
export type AppliedMemoryOps = {
  threadId?: string
  added: MemoryItem[]
  updated: MemoryItem[]
  removed: MemoryItem[]
  previous?: { updated: MemoryItem[]; evicted: MemoryItem[] }
}

export type ThreadMemory = {
  summary: string
  concepts: string[]
  struggles: string[]
  openLoops: string[]
  upToMessageId: string
}

export type ContextChunk = { ref: string; docName: string; locator?: string; text: string } // ref = 'S1'…
export type AttachmentRef = { docId: string; name: string; kind: 'pdf' | 'docx' | 'text'; pages?: number }

/** Context-window sections shown in the Dimaag map (fixed order from shared/context-map.ts). */
export type ContextLayerId =
  | 'rules'
  | 'persona'
  | 'soul'
  | 'learnerMemories'
  | 'folderBrief'
  | 'selfLearn'
  | 'threadMemory'
  | 'studyMaterial'
  | 'turn'
  | 'history'
  | 'free'

/** One slice of the assembled prompt with its token cost and optional tier cap. */
export type ContextLayer = {
  id: ContextLayerId
  tokens: number
  /** Tier allocation for layers that own one; absent for unbudgeted/free slices. */
  budgetTokens?: number
}

/** Auto-compaction state captured with one replied turn. */
export type ContextCompaction = {
  /** Pressure percentage at which compaction arms (80). */
  thresholdPercent: number
  /** Total planned input tokens as a rounded percentage of the input budget. */
  pressurePercent: number
  /** `compacted`: overflow was summarised with this reply; `armed`: next overflow will. */
  state: 'ok' | 'armed' | 'compacted'
  queuedMessages: number
  queuedTokens: number
  /** True when the server's budget guard had to trim this request. */
  trimmed: boolean
}

/**
 * Authoritative context-window snapshot built server-side from the fitted
 * request that produced an assistant reply, then stored on its metadata so
 * the Dimaag map can render without re-running retrieval.
 */
export type ContextSnapshot = {
  version: 1
  tier: TierId
  capturedAt: number
  inputBudgetTokens: number
  /** Sum of estimated tokens in every non-free layer. */
  usedTokens: number
  layers: ContextLayer[]
  compaction: ContextCompaction
}

/** Provider-reported token usage plus cache breakdown when the provider sends it. */
export type TokenUsage = {
  inputTokens: number
  outputTokens: number
  /** Prompt tokens served from the provider prefix cache. */
  cacheReadTokens?: number
  /** Prompt tokens written to the provider cache (when providers report it). */
  cacheWriteTokens?: number
}

export type NiniMetadata = {
  createdAt: number
  tier?: TierId
  personaId?: string
  reasoningMs?: number
  promptVersion?: string
  interrupted?: boolean
  feedback?: Feedback
  intent?: ChatIntent
  attachments?: AttachmentRef[]
  memoryIds?: string[] // memories sent with this turn (client-set, for the WorkTrace)
  usage?: TokenUsage // from the provider, for the Dimaag meter + cache hit rate
  contextSnapshot?: ContextSnapshot // server-built Dimaag map for this reply
}

/** Side-call meme attached to a reply: curated memegen template, captions and canonical image URL. */
export type MemeData = {
  template: string
  lines: string[]
  url: string
}

export type NiniDataParts = {
  meme: MemeData
  concept: { name: string; subject?: string }
  title: { title: string } // transient
  threadMemory: ThreadMemory // transient
  memoryOps: MemoryOps // transient
  memoryChip: AppliedMemoryOps // client-only: persisted chip + undo snapshot for one turn
  learnProbe: LearnProbe // transient
  notice: { kind: 'tier-fallback' | 'context-trimmed'; text: string }
  marker: { kind: 'compaction' | 'character-switch' | 'level-switch' | 'quiz-done' | 'rewind'; text: string } // client-only thread markers
}
// Study-material citations travel as standard AI SDK `source-document` parts:
// { type: 'source-document', sourceId: 'S1', mediaType: 'text/plain', title: 'notes.pdf · p.4', filename: 'notes.pdf' }

export type NiniUIMessage = UIMessage<NiniMetadata, NiniDataParts>

export type ChatRequestBody = {
  id: string
  messages: NiniUIMessage[]
  tier: TierId
  persona: PersonaConfig
  soul: SoulPayload
  intent: ChatIntent
  /** Optional folder brief (stable per thread); learner-authored study context. */
  folderBrief?: string
  /** Scoped self-learning notes selected client-side within the tier budget. */
  selfLearn?: SelfLearnPayload
  /** Folder name (sanitised server-side) for scoped self-learning prompt labels and probes. */
  learnFolderName?: string
  /** True only when the client cadence allows one occasional self-learning probe. */
  wantLearnProbe?: boolean
  threadMemory?: ThreadMemory
  compact?: NiniUIMessage[]
  context: ContextChunk[]
  /** Full memory index for the memory-ops side-call only; never rendered in the main prompt. */
  memoryIndex?: Pick<MemoryItem, 'id' | 'text' | 'kind'>[]
  /** Study docs are in scope for this thread but no chunk matched (L5 "notes nahi hai" hint). */
  notesInScope?: boolean
  wantTitle: boolean
  wantMemoryOps: boolean
  /** Eligible for one occasional side-call meme (off in Seedha tone, settings off, or recent meme). */
  wantMeme?: boolean
}

export type QuizDifficulty = 'aasan' | 'theek-thaak' | 'dimaag-hila-de'
export type QuizQuestionStyle = 'balanced' | 'concept' | 'numerical'

export type QuizRequestBody = {
  threadId: string
  tier: TierId
  persona: PersonaConfig
  soul: SoulPayload
  difficulty: QuizDifficulty
  count: number
  topic?: string
  prompt?: string
  style?: QuizQuestionStyle
  focusConcepts: string[]
  transcript: string
  context: ContextChunk[]
}

export type QuizOption = { id: 'a' | 'b' | 'c' | 'd'; text: string; whyWrong?: string }
export type QuizQuestion = {
  id: string
  concept: string
  prompt: string
  options: QuizOption[]
  correctId: QuizOption['id']
  nudge: string
  explanation: string
}
export type Quiz = { id: string; title: string; topic: string; difficulty: QuizDifficulty; questions: QuizQuestion[] }

export type StudioFormFactor = 'mobile' | 'tablet' | 'desktop'
export type StudioDeviceInfo = {
  formFactor: StudioFormFactor
  width: number
  height: number
  touch: boolean
  orientation: 'portrait' | 'landscape'
}

export type StudioBaseRequestBody = {
  threadId: string
  tier: TierId
  persona: PersonaConfig
  soul: SoulPayload
  prompt: string
  topic?: string
  model: StudioModelChoice
  device: StudioDeviceInfo
  transcript: string
  context: ContextChunk[]
}

export type CheatSheetSection = {
  heading: string
  badge: string
  points: string[]
}

export type CheatSheetFormula = {
  name: string
  formula: string
  note: string
}

export type CheatSheetExample = {
  prompt: string
  steps: string[]
  answer: string
}

export type CheatSheetData = {
  title: string
  topic: string
  hook: string
  metaphor: string
  sections: CheatSheetSection[]
  formulas: CheatSheetFormula[]
  mnemonics: string[]
  examples: CheatSheetExample[]
  traps: string[]
  quickRecall: string[]
}

export type VisualSection = {
  heading: string
  points: string[]
}

export type VisualFlowStep = {
  label: string
  detail: string
}

export type VisualExample = {
  question: string
  steps: string[]
  answer: string
}

export type VisualMode = 'nini' | 'professional'

export type VisualisationData = {
  title: string
  subtitle: string
  topic: string
  bigIdea: string
  sections: VisualSection[]
  flow: VisualFlowStep[]
  formulas: CheatSheetFormula[]
  example: VisualExample
  memoryHook: string
  traps: string[]
  quickRecall: string[]
  takeaway: string
}


// ---------------------------------------------------------------------------
// Studio HTML artifacts (plan: docs/plans/2026-12-16-studio-generative-ui.md)
// ---------------------------------------------------------------------------

export type StudioArtifactKind = 'game' | 'cheatsheet' | 'visual'

export const STUDIO_ARTIFACT_KINDS: readonly StudioArtifactKind[] = ['game', 'cheatsheet', 'visual']

/** Metadata read from the artifact's `<meta name="nini:*">` tags (fallbacks from the request). */
export type StudioArtifactMeta = {
  title: string
  topic: string
  description: string
  /** Games only: the chosen mechanic (e.g. "aim & launch"). */
  mechanic?: string
  /** Art style the artifact committed to (e.g. "neon arcade"). */
  artStyle?: string
  /** Games: how-to-play steps, pipe-separated in `nini:howto`. */
  howToPlay?: string[]
}

export type StudioArtifact = StudioArtifactMeta & {
  kind: StudioArtifactKind
  html: string
  /** True when a repair call (server or client) fixed the first draft. */
  repaired?: boolean
}

/** Request body for `POST /api/studio/generate` (streamed HTML artifact). */
export type StudioGenerateRequestBody = StudioBaseRequestBody & {
  kind: StudioArtifactKind
  /** Visual only: playful NiNi or clean professional poster. */
  mode?: VisualMode
  /** Last few art styles / mechanics so consecutive items look different. */
  recentStyles?: string[]
  recentMechanics?: string[]
}

/** Request body for `POST /api/studio/revise` (full HTML rewrite of a saved artifact). */
export type StudioReviseRequestBody = StudioBaseRequestBody & {
  kind: StudioArtifactKind
  mode?: VisualMode
  previousHtml: string
  title: string
}

/** Request body for `POST /api/studio/repair` (fix runtime or static-check errors). */
export type StudioRepairRequestBody = StudioBaseRequestBody & {
  kind: StudioArtifactKind
  mode?: VisualMode
  html: string
  errors: string[]
}

/** Server-sent events emitted by /api/studio/generate, /revise and /repair. */
export type StudioStreamEvent =
  | { type: 'progress'; chars: number }
  /** Cheat sheets and visuals: the separate AI verification / fix stage started. */
  | { type: 'stage'; stage: 'verifying' | 'fixing' }
  | { type: 'done'; artifact: StudioArtifact }
  | { type: 'error'; code: ApiErrorCode }

// ---------------------------------------------------------------------------
// Flashcards tool (plan: docs/plans/2026-12-17-flashcards-tool.md)
// A deck is structured data (not an HTML artifact): one question on the front,
// one answer on the back, optional hint and tag, all validated at the boundary.
// ---------------------------------------------------------------------------

export type FlashcardCard = {
  question: string
  /** Short Hinglish nudge shown on the answer side; never the answer itself. */
  hint?: string
  /** Tiny label like "Formula", "Trap" or "Definition". */
  tag?: string
  answer: string
}

export type FlashcardDeckData = {
  title: string
  topic: string
  description: string
  cards: FlashcardCard[]
}

/** Request body for `POST /api/studio/flashcards` (same base context as the studio generators). */
export type FlashcardGenerateRequestBody = StudioBaseRequestBody

/** Server-sent events emitted by /api/studio/flashcards. */
export type FlashcardStreamEvent =
  | { type: 'progress'; chars: number }
  | { type: 'done'; deck: FlashcardDeckData }
  | { type: 'error'; code: ApiErrorCode }

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'UPSTREAM_TIMEOUT'
  | 'INTERNAL'
export type ApiErrorBody = { error: { code: ApiErrorCode; message: string } } // message: Hinglish, user-safe
