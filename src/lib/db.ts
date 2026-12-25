import { LIMITS } from '@shared/limits'
import { isAllowedAvatarValue } from '@shared/avatar'
// src/lib/db.ts, Dexie database (v1), storage resilience bus, live-query helper
// and JSON backup / restore. Repositories in src/lib/repos/* own table-specific reads.
import { SoulSchema } from '@shared/schemas'
import { isVoiceId } from '@shared/voices'
import { isNotebookColorIndex, type NotebookColorIndex } from '@/lib/notebook-style'
import type {
  LearnNote,
  MemoryItem,
  NiniUIMessage,
  CheatSheetData,
  FlashcardDeckData,
  PersonaConfig,
  Quiz,
  Soul,
  StudioArtifactMeta,
  StudioFormFactor,
  StudioModelChoice,
  VisualMode,
  VisualisationData,
  ThreadMemory,
  TierId,
} from '@shared/types'
import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { copy } from '@/copy'
import { activeDbName } from '@/lib/user-scope'

export type Notebook = {
  id: string
  /** Parent folder for nested Stash folders; null/undefined = top level. */
  parentId?: string | null
  name: string
  /** Optional folder brief following NiNi in every chat of this folder. */
  brief?: string
  /** Legacy emoji (also the fallback when no react-icons `icon` is set). */
  emoji: string
  /** User-picked icon id from `NOTEBOOK_ICONS`; absent means use `emoji`. */
  icon?: string
  colorIndex: NotebookColorIndex
  pinned: boolean
  createdAt: number
  updatedAt: number
}

export type Thread = {
  id: string
  notebookId: string | null
  title: string
  titleStatus: 'pending' | 'done' | 'manual'
  personaId: string
  tier: TierId
  pinned: boolean
  memory?: ThreadMemory
  /** Last user turn when a self-learning probe was actually shown (pacing). */
  learnProbeTurn?: number
  /** Total self-learning probes shown in this chat (pacing cap). */
  learnProbeCount?: number
  userTurns: number
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type StoredMessage = NiniUIMessage & { threadId: string; seq: number }

/** Cached ElevenLabs reply audio, keyed by voice preset + text hash. */
export type VoiceClipRecord = {
  key: string
  createdAt: number
  blob: Blob
}

export type StudyDoc = {
  id: string
  notebookId: string | null
  threadId: string | null
  /**
   * Where the doc was uploaded: `'chat'` = attached in one chat (never shared
   * with other chats, even when filed in a folder); `'folder'` = uploaded to a
   * folder/Stash (shared with that folder's chats while it stays unlinked or
   * through `doc.threadId` home link). Absent on legacy rows: treated as a
   * folder doc only while `threadId` is null.
   */
  origin?: 'chat' | 'folder'
  name: string
  kind: 'pdf' | 'docx' | 'text'
  bytes: number
  pages?: number
  text: string
  needsOcr: boolean
  createdAt: number
}

export type DocChunk = {
  id: string
  docId: string
  notebookId: string | null
  threadId: string | null
  ref: number
  locator?: string
  text: string
}

export type QuizRecord = {
  id: string
  threadId: string
  quiz: Quiz
  answers: Record<string, { picked: string; attempts: number; hinted: boolean }>
  score: number
  createdAt: number
}

export type ConceptRecord = {
  id: string
  name: string
  subject?: string
  score: number
  status: 'shaky' | 'learning' | 'solid'
  lastThreadId?: string
  updatedAt: number
}

export type ProgressEvent = {
  id: string
  type: 'learn-turn' | 'got-it' | 'quiz-answer' | 'quiz-complete' | 'mission-complete'
  points: number
  at: number
  day: string // YYYY-MM-DD, local time
}

/** Soul is a single row keyed `'me'` in the `soul` table. */
export type StoredSoul = Soul & { key: 'me' }

export const SOUL_KEY = 'me' as const

export type StudioKind = 'game' | 'cheatsheet' | 'visual' | 'flashcard'

export type StudioFolder = {
  id: string
  kind: StudioKind
  parentId?: string | null
  name: string
  emoji: string
  icon?: string
  colorIndex: NotebookColorIndex
  createdAt: number
  updatedAt: number
}

export type GameRecord = {
  id: string
  folderId: string | null
  title: string
  topic: string
  description: string
  howToPlay: string[]
  explanation: string
  html: string
  /** HTML artifact metadata (mechanic, art style, how-to-play); absent on legacy template games. */
  meta?: StudioArtifactMeta
  /** Original learner prompt, reused when requesting changes. */
  prompt: string
  personaId: string
  personaName: string
  personaEmoji: string
  model: StudioModelChoice
  device: StudioFormFactor
  sourceThreadId?: string | null
  revisions: number
  createdAt: number
  updatedAt: number
}

export type CheatSheetRecord = {
  id: string
  folderId: string | null
  title: string
  topic: string
  /** Model-written HTML artifact (new items). */
  html?: string
  meta?: StudioArtifactMeta
  /** Legacy template data; present on items created before HTML artifacts. */
  data?: CheatSheetData
  prompt: string
  personaId: string
  model: StudioModelChoice
  device: StudioFormFactor
  sourceThreadId?: string | null
  createdAt: number
  updatedAt: number
}

export type VisualRecord = {
  id: string
  folderId: string | null
  title: string
  topic: string
  mode: VisualMode
  /** Model-written HTML artifact (new items). */
  html?: string
  meta?: StudioArtifactMeta
  /** Legacy template data; present on items created before HTML artifacts. */
  data?: VisualisationData
  prompt: string
  personaId: string
  model: StudioModelChoice
  device: StudioFormFactor
  sourceThreadId?: string | null
  createdAt: number
  updatedAt: number
}

/** A saved flashcard deck (structured data, rendered by FlashcardViewer). */
export type FlashcardDeckRecord = {
  id: string
  folderId: string | null
  title: string
  topic: string
  description: string
  cards: FlashcardDeckData['cards']
  prompt: string
  personaId: string
  model: StudioModelChoice
  device: StudioFormFactor
  sourceThreadId?: string | null
  createdAt: number
  updatedAt: number
}

export class NiniDatabase extends Dexie {
  notebooks!: Table<Notebook, string>
  threads!: Table<Thread, string>
  messages!: Table<StoredMessage, string>
  docs!: Table<StudyDoc, string>
  chunks!: Table<DocChunk, string>
  personas!: Table<PersonaConfig, string>
  quizzes!: Table<QuizRecord, string>
  soul!: Table<StoredSoul, string>
  memories!: Table<MemoryItem, string>
  learnNotes!: Table<LearnNote, string>
  concepts!: Table<ConceptRecord, string>
  progress!: Table<ProgressEvent, string>
  studioFolders!: Table<StudioFolder, string>
  games!: Table<GameRecord, string>
  cheatsheets!: Table<CheatSheetRecord, string>
  visuals!: Table<VisualRecord, string>
  flashcards!: Table<FlashcardDeckRecord, string>
  voiceClips!: Table<VoiceClipRecord, string>

  constructor() {
    // Active DB name is resolved per signed-in account (src/lib/user-scope.ts);
    // the first account keeps the legacy `nini` database.
    super(activeDbName())
    // v1 is frozen once shipped: add `this.version(2).stores(...).upgrade(...)` for changes.
    this.version(1).stores({
      notebooks: 'id, pinned, updatedAt',
      threads: 'id, notebookId, updatedAt, pinned, deletedAt',
      messages: 'id, threadId, [threadId+seq]',
      docs: 'id, notebookId, threadId',
      chunks: 'id, docId, notebookId, threadId',
      personas: 'id',
      quizzes: 'id, threadId, createdAt',
      soul: 'key',
      memories: 'id, kind, pinned, lastUsedAt',
      concepts: 'id, status, updatedAt',
      progress: 'id, day, type',
    })
    this.version(2).stores({
      notebooks: 'id, parentId, pinned, updatedAt',
    })
    this.version(3).stores({
      studioFolders: 'id, kind, parentId, updatedAt',
      games: 'id, folderId, createdAt, updatedAt',
      cheatsheets: 'id, folderId, createdAt, updatedAt',
      visuals: 'id, folderId, createdAt, updatedAt',
    })
    // v4: studio items may carry model-written `html` + `meta`; legacy `data` stays for old rows.
    this.version(4).stores({
      games: 'id, folderId, createdAt, updatedAt',
      cheatsheets: 'id, folderId, createdAt, updatedAt',
      visuals: 'id, folderId, createdAt, updatedAt',
    })
    // v5: Flashcards decks (structured flip cards) live beside the HTML studio artifacts.
    this.version(5).stores({
      flashcards: 'id, folderId, createdAt, updatedAt',
    })
    // v6: Scoped self-learning notes (chat, folder or everywhere). Existing rows stay.
    this.version(6).stores({
      learnNotes: 'id, scope, scopeId, kind, pinned, lastUsedAt, updatedAt',
    })
    // v7: Local cache of generated character-voice clips (excluded from backups).
    this.version(7).stores({
      voiceClips: 'key, createdAt',
    })
  }
}

export const db = new NiniDatabase()

// ---------------------------------------------------------------------------
// Storage health bus, tiny, dependency-free, safe to call from any repo.
// ---------------------------------------------------------------------------

export type StorageHealth = 'ok' | 'unavailable' | 'nearly-full'

export type StorageEvent =
  | { type: 'health'; health: StorageHealth }
  | { type: 'storage-error'; errorName: string; health: StorageHealth }

type StorageListener = (event: StorageEvent) => void

const storageListeners = new Set<StorageListener>()
let currentHealth: StorageHealth | null = null
let lastErrorName: string | null = null
let persistRequested = false

const QUOTA_ERROR_NAMES = new Set(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'])

export function subscribeStorage(listener: StorageListener): () => void {
  storageListeners.add(listener)
  return () => {
    storageListeners.delete(listener)
  }
}

export function getStorageHealth(): StorageHealth | null {
  return currentHealth
}

function emitStorage(event: StorageEvent): void {
  for (const listener of [...storageListeners]) {
    try {
      listener(event)
    } catch {
      // A broken listener must never break a data operation.
    }
  }
}

function setHealth(next: StorageHealth): void {
  if (currentHealth === next) return
  currentHealth = next
  if (next === 'ok') lastErrorName = null
  emitStorage({ type: 'health', health: next })
}

function namedError(name: string): Error {
  const error = new Error(name)
  error.name = name
  return error
}

function errorNameOf(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const candidate = (error as { name?: unknown }).name
    if (typeof candidate === 'string') return candidate
  }
  return 'UnknownError'
}

function reportStorageError(error: unknown): StorageHealth {
  const errorName = errorNameOf(error)
  const health: StorageHealth = QUOTA_ERROR_NAMES.has(errorName) ? 'nearly-full' : 'unavailable'
  if (currentHealth !== health || lastErrorName !== errorName) {
    currentHealth = health
    lastErrorName = errorName
    emitStorage({ type: 'storage-error', errorName, health })
  }
  return health
}

function reportMissingStorage(): StorageHealth {
  return reportStorageError(namedError('InvalidStateError'))
}

/** True when a browser IndexedDB API is reachable (private-mode getters can throw). */
export function isStorageSupported(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null
  } catch {
    return false
  }
}

/**
 * Runs a DB operation and converts storage failures (quota, blocked/private IDB)
 * into a storage-bus event instead of throwing into the UI (Review Focus 4).
 */
export async function withStorage<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  if (!isStorageSupported()) {
    reportMissingStorage()
    return fallback
  }
  try {
    return await run()
  } catch (error) {
    reportStorageError(error)
    return fallback
  }
}

/** Fire-and-forget write guard. Returns false (and emits) when storage fails. */
export async function persist(run: () => Promise<unknown>): Promise<boolean> {
  if (!isStorageSupported()) {
    reportMissingStorage()
    return false
  }
  try {
    await run()
    return true
  } catch (error) {
    reportStorageError(error)
    return false
  }
}

/**
 * `useLiveQuery` wrapper: never throws on unavailable storage, returns the
 * fallback while loading or when IndexedDB is blocked, and reports failures.
 */
export function useLive<T>(query: () => Promise<T>, deps: readonly unknown[], fallback: T): T {
  return useLiveQuery(
    async (): Promise<T> => {
      if (!isStorageSupported()) {
        reportMissingStorage()
        return fallback
      }
      try {
        return await query()
      } catch (error) {
        reportStorageError(error)
        return fallback
      }
    },
    [...deps],
    fallback,
  )
}

if (typeof window !== 'undefined') {
  db.on('blocked', () => {
    reportStorageError(namedError('InvalidStateError'))
  })
}

async function requestPersistentStorage(): Promise<void> {
  if (persistRequested) return
  persistRequested = true
  try {
    if (typeof navigator === 'undefined') return
    await navigator.storage?.persist?.()
  } catch {
    // Persistence is best-effort; a denied request must not fail anything.
  }
}

/** Health check: DB readable? then is the origin's storage almost full? */
export async function storageHealth(): Promise<StorageHealth> {
  await requestPersistentStorage()
  if (!isStorageSupported()) {
    reportMissingStorage()
    return 'unavailable'
  }
  try {
    await db.open()
    await db.threads.limit(1).toArray()
  } catch (error) {
    reportStorageError(error)
    return 'unavailable'
  }
  let next: StorageHealth = 'ok'
  if (typeof navigator !== 'undefined') {
    try {
      const estimate = await navigator.storage?.estimate?.()
      if (
        estimate &&
        typeof estimate.usage === 'number' &&
        typeof estimate.quota === 'number' &&
        estimate.quota > 0 &&
        estimate.usage / estimate.quota > 0.9
      ) {
        next = 'nearly-full'
      }
    } catch {
      // Storage estimates are best-effort.
    }
  }
  setHealth(next)
  return next
}

/** App-start helper: asks for persistent storage once, then checks health. */
export async function initStorageHealth(): Promise<StorageHealth> {
  return storageHealth()
}

// ---------------------------------------------------------------------------
// Data portability, export, validated merge-import, wipe.
// ---------------------------------------------------------------------------

export const DATA_SCHEMA_VERSION = 1
const MAX_IMPORT_BYTES = 25 * 1024 * 1024 // reject oversized backups before reading/parsing

export type ExportTableName =
  | 'notebooks'
  | 'threads'
  | 'messages'
  | 'docs'
  | 'chunks'
  | 'personas'
  | 'quizzes'
  | 'soul'
  | 'memories'
  | 'learnNotes'
  | 'concepts'
  | 'progress'
  | 'studioFolders'
  | 'games'
  | 'cheatsheets'
  | 'visuals'
  | 'flashcards'

export type NiniExportTables = {
  notebooks: Notebook[]
  threads: Thread[]
  messages: StoredMessage[]
  docs: StudyDoc[]
  chunks: DocChunk[]
  personas: PersonaConfig[]
  quizzes: QuizRecord[]
  soul: StoredSoul[]
  memories: MemoryItem[]
  learnNotes: LearnNote[]
  concepts: ConceptRecord[]
  progress: ProgressEvent[]
  studioFolders: StudioFolder[]
  games: GameRecord[]
  cheatsheets: CheatSheetRecord[]
  visuals: VisualRecord[]
  flashcards: FlashcardDeckRecord[]
}

export type NiniExport = {
  schemaVersion: typeof DATA_SCHEMA_VERSION
  exportedAt: number
  tables: NiniExportTables
}

export type ImportSummary = {
  schemaVersion: number
  importedAt: number
  counts: Record<ExportTableName, number>
}

export type DataErrorCode =
  | 'read-failed'
  | 'write-failed'
  | 'invalid-json'
  | 'invalid-format'
  | 'unsupported-version'

export class DataError extends Error {
  readonly code: DataErrorCode

  constructor(code: DataErrorCode, message: string) {
    super(message)
    this.name = 'DataError'
    this.code = code
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'
const isNullableString = (value: unknown): value is string | null =>
  value === null || isString(value)
const isFormulaArray = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      isRecord(item) &&
      isString(item.name) &&
      isString(item.formula) &&
      isString(item.note),
  )

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString)
const isOneOf = <T extends string>(value: unknown, options: readonly T[]): value is T =>
  typeof value === 'string' && (options as readonly string[]).includes(value)
const isLevel = (value: unknown): value is number =>
  isNumber(value) && Number.isInteger(value) && value >= 0 && value <= 5

const TITLE_STATUSES = ['pending', 'done', 'manual'] as const
const TIER_IDS: readonly TierId[] = ['chhota', 'medium', 'bada', 'xl', 'baahubali']
const MESSAGE_ROLES = ['system', 'user', 'assistant'] as const
const DOC_KINDS = ['pdf', 'docx', 'text'] as const
const CONCEPT_STATUSES = ['shaky', 'learning', 'solid'] as const
const PROGRESS_TYPES = [
  'learn-turn',
  'got-it',
  'quiz-answer',
  'quiz-complete',
  'mission-complete',
] as const
const MEMORY_KINDS = ['preference', 'struggle', 'strength', 'goal', 'interest', 'fact'] as const
const MEMORY_SOURCES = ['onboarding', 'chat', 'quiz', 'user'] as const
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
const QUIZ_DIFFICULTIES = ['aasan', 'theek-thaak', 'dimaag-hila-de'] as const
const STUDIO_KINDS = ['game', 'cheatsheet', 'visual', 'flashcard'] as const
const STUDIO_MODELS = ['auto', 'fast', 'pro'] as const
const STUDIO_DEVICES = ['mobile', 'tablet', 'desktop'] as const
const VISUAL_MODES = ['nini', 'professional'] as const
const QUIZ_OPTION_IDS = ['a', 'b', 'c', 'd'] as const

const isThreadMemory = (value: unknown): value is ThreadMemory =>
  isRecord(value) &&
  isString(value.summary) &&
  isStringArray(value.concepts) &&
  isStringArray(value.struggles) &&
  isStringArray(value.openLoops) &&
  isString(value.upToMessageId)

const isNotebook = (value: unknown): value is Notebook =>
  isRecord(value) &&
  isString(value.id) &&
  (value.parentId === undefined || isNullableString(value.parentId)) &&
  isString(value.name) &&
  (value.brief === undefined ||
    (isString(value.brief) && value.brief.length <= LIMITS.folderBriefChars)) &&
  isString(value.emoji) &&
  (value.icon === undefined || (isString(value.icon) && value.icon.length <= 32)) &&
  isNotebookColorIndex(value.colorIndex) &&
  isBoolean(value.pinned) &&
  isNumber(value.createdAt) &&
  isNumber(value.updatedAt)

const isThread = (value: unknown): value is Thread =>
  isRecord(value) &&
  isString(value.id) &&
  isNullableString(value.notebookId) &&
  isString(value.title) &&
  isOneOf(value.titleStatus, TITLE_STATUSES) &&
  isString(value.personaId) &&
  isOneOf(value.tier, TIER_IDS) &&
  isBoolean(value.pinned) &&
  (value.memory === undefined || isThreadMemory(value.memory)) &&
  (value.learnProbeTurn === undefined || isNumber(value.learnProbeTurn)) &&
  (value.learnProbeCount === undefined || isNumber(value.learnProbeCount)) &&
  isNumber(value.userTurns) &&
  isNumber(value.createdAt) &&
  isNumber(value.updatedAt) &&
  (value.deletedAt === undefined || isNumber(value.deletedAt))

const isStoredMessage = (value: unknown): value is StoredMessage =>
  isRecord(value) &&
  isString(value.id) &&
  isOneOf(value.role, MESSAGE_ROLES) &&
  Array.isArray(value.parts) &&
  value.parts.every((part) => isRecord(part) && isString(part.type)) &&
  isString(value.threadId) &&
  isNumber(value.seq)

const isStudyDoc = (value: unknown): value is StudyDoc =>
  isRecord(value) &&
  isString(value.id) &&
  isNullableString(value.notebookId) &&
  isNullableString(value.threadId) &&
  (value.origin === undefined || value.origin === 'chat' || value.origin === 'folder') &&
  isString(value.name) &&
  isOneOf(value.kind, DOC_KINDS) &&
  isNumber(value.bytes) &&
  (value.pages === undefined || isNumber(value.pages)) &&
  isString(value.text) &&
  isBoolean(value.needsOcr) &&
  isNumber(value.createdAt)

const isDocChunk = (value: unknown): value is DocChunk =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.docId) &&
  isNullableString(value.notebookId) &&
  isNullableString(value.threadId) &&
  isNumber(value.ref) &&
  (value.locator === undefined || isString(value.locator)) &&
  isString(value.text)

const isPersona = (value: unknown): value is PersonaConfig =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  isString(value.emoji) &&
  (value.avatar === undefined ||
    (isString(value.avatar) && isAllowedAvatarValue(value.avatar))) &&
  isString(value.tagline) &&
  isString(value.soul) &&
  isLevel(value.sarcasm) &&
  isOneOf(value.style, TEACHING_STYLES) &&
  isStringArray(value.analogyWorlds) &&
  isStringArray(value.catchphrases) &&
  isString(value.greeting) &&
  (value.accent === 0 || value.accent === 1 || value.accent === 2) &&
  (value.voiceId === undefined || isVoiceId(value.voiceId)) &&
  isBoolean(value.builtIn) &&
  (value.createdAt === undefined || isNumber(value.createdAt)) &&
  (value.updatedAt === undefined || isNumber(value.updatedAt))

const isQuizOption = (value: unknown): boolean =>
  isRecord(value) &&
  isOneOf(value.id, QUIZ_OPTION_IDS) &&
  isString(value.text) &&
  (value.whyWrong === undefined || isString(value.whyWrong))

const isQuizQuestion = (value: unknown): boolean =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.concept) &&
  isString(value.prompt) &&
  Array.isArray(value.options) &&
  value.options.every(isQuizOption) &&
  isOneOf(value.correctId, QUIZ_OPTION_IDS) &&
  isString(value.nudge) &&
  isString(value.explanation)

const isQuiz = (value: unknown): value is Quiz =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.title) &&
  isString(value.topic) &&
  isOneOf(value.difficulty, QUIZ_DIFFICULTIES) &&
  Array.isArray(value.questions) &&
  value.questions.every(isQuizQuestion)

const isQuizAnswer = (value: unknown): boolean =>
  isRecord(value) && isString(value.picked) && isNumber(value.attempts) && isBoolean(value.hinted)

const isQuizRecord = (value: unknown): value is QuizRecord =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.threadId) &&
  isQuiz(value.quiz) &&
  isRecord(value.answers) &&
  Object.values(value.answers).every(isQuizAnswer) &&
  isNumber(value.score) &&
  isNumber(value.createdAt)

const isSoul = (value: unknown): value is Soul =>
  isRecord(value) &&
  isString(value.name) &&
  isOneOf(value.addressAs, ADDRESS_AS) &&
  isOneOf(value.stage, STUDY_STAGES) &&
  (value.examGoal === undefined || isString(value.examGoal)) &&
  (value.examDate === undefined || isString(value.examDate)) &&
  isStringArray(value.strongSubjects) &&
  isStringArray(value.scarySubjects) &&
  isStringArray(value.interests) &&
  isOneOf(value.learnStyle, TEACHING_STYLES) &&
  isOneOf(value.hinglish, HINGLISH_MIXES) &&
  isLevel(value.roastLevel) &&
  isNumber(value.updatedAt) &&
  SoulSchema.safeParse(value).success

const isStoredSoul = (value: unknown): value is StoredSoul =>
  isRecord(value) && value.key === SOUL_KEY && isSoul(value)

const isMemoryItem = (value: unknown): value is MemoryItem =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.text) &&
  isOneOf(value.kind, MEMORY_KINDS) &&
  isOneOf(value.source, MEMORY_SOURCES) &&
  isBoolean(value.pinned) &&
  isNumber(value.createdAt) &&
  isNumber(value.updatedAt) &&
  (value.lastUsedAt === undefined || isNumber(value.lastUsedAt))

const LEARN_SCOPES = ['global', 'folder', 'thread'] as const
const LEARN_SOURCES = ['probe', 'user'] as const

const isLearnNote = (value: unknown): value is LearnNote =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.text) &&
  isOneOf(value.kind, MEMORY_KINDS) &&
  isOneOf(value.scope, LEARN_SCOPES) &&
  (value.scopeId === undefined || isString(value.scopeId)) &&
  isOneOf(value.source, LEARN_SOURCES) &&
  isBoolean(value.pinned) &&
  isNumber(value.createdAt) &&
  isNumber(value.updatedAt) &&
  (value.lastUsedAt === undefined || isNumber(value.lastUsedAt))

const isConceptRecord = (value: unknown): value is ConceptRecord =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  (value.subject === undefined || isString(value.subject)) &&
  isNumber(value.score) &&
  isOneOf(value.status, CONCEPT_STATUSES) &&
  (value.lastThreadId === undefined || isString(value.lastThreadId)) &&
  isNumber(value.updatedAt)

const isProgressEvent = (value: unknown): value is ProgressEvent =>
  isRecord(value) &&
  isString(value.id) &&
  isOneOf(value.type, PROGRESS_TYPES) &&
  isNumber(value.points) &&
  isNumber(value.at) &&
  isString(value.day) &&
  /^\d{4}-\d{2}-\d{2}$/.test(value.day)


const isStudioFolder = (value: unknown): value is StudioFolder =>
  isRecord(value) &&
  isString(value.id) &&
  isOneOf(value.kind, STUDIO_KINDS) &&
  (value.parentId === undefined || isNullableString(value.parentId)) &&
  isString(value.name) &&
  isString(value.emoji) &&
  (value.icon === undefined || isString(value.icon)) &&
  isNotebookColorIndex(value.colorIndex) &&
  isNumber(value.createdAt) &&
  isNumber(value.updatedAt)

const hasStudioMeta = (value: Record<string, unknown>): boolean =>
  isString(value.id) &&
  isNullableString(value.folderId) &&
  isString(value.title) &&
  isString(value.topic) &&
  isString(value.prompt) &&
  isString(value.personaId) &&
  isOneOf(value.model, STUDIO_MODELS) &&
  isOneOf(value.device, STUDIO_DEVICES) &&
  (value.sourceThreadId === undefined || isNullableString(value.sourceThreadId)) &&
  isNumber(value.createdAt) &&
  isNumber(value.updatedAt)

const isStudioArtifactMeta = (value: unknown): value is StudioArtifactMeta =>
  isRecord(value) &&
  isString(value.title) &&
  isString(value.topic) &&
  isString(value.description) &&
  (value.mechanic === undefined || isString(value.mechanic)) &&
  (value.artStyle === undefined || isString(value.artStyle)) &&
  (value.howToPlay === undefined || isStringArray(value.howToPlay))

const hasOptionalMeta = (value: Record<string, unknown>): boolean =>
  value.meta === undefined || isStudioArtifactMeta(value.meta)

const hasHtmlArtifact = (value: Record<string, unknown>): boolean =>
  isString(value.html) && isStudioArtifactMeta(value.meta)

const isGameRecord = (value: unknown): value is GameRecord =>
  isRecord(value) &&
  hasStudioMeta(value) &&
  hasOptionalMeta(value) &&
  isString(value.description) &&
  isStringArray(value.howToPlay) &&
  isString(value.explanation) &&
  isString(value.html) &&
  isString(value.personaName) &&
  isString(value.personaEmoji) &&
  isNumber(value.revisions)

const isLegacyCheatSheetData = (value: unknown): value is CheatSheetData =>
  isRecord(value) &&
  isString(value.title) &&
  isString(value.topic) &&
  isString(value.hook) &&
  isString(value.metaphor) &&
  isFormulaArray(value.formulas) &&
  isStringArray(value.mnemonics) &&
  isStringArray(value.traps) &&
  isStringArray(value.quickRecall) &&
  Array.isArray(value.sections) &&
  value.sections.every(
    (section) =>
      isRecord(section) &&
      isString(section.heading) &&
      isString(section.badge) &&
      isStringArray(section.points),
  ) &&
  Array.isArray(value.examples) &&
  value.examples.every(
    (example) =>
      isRecord(example) &&
      isString(example.prompt) &&
      isStringArray(example.steps) &&
      isString(example.answer),
  )

const isLegacyVisualData = (value: unknown): value is VisualisationData =>
  isRecord(value) &&
  isString(value.title) &&
  isString(value.subtitle) &&
  isString(value.topic) &&
  isString(value.bigIdea) &&
  isString(value.memoryHook) &&
  isString(value.takeaway) &&
  isFormulaArray(value.formulas) &&
  isStringArray(value.traps) &&
  isStringArray(value.quickRecall) &&
  Array.isArray(value.sections) &&
  value.sections.every(
    (section) =>
      isRecord(section) && isString(section.heading) && isStringArray(section.points),
  ) &&
  Array.isArray(value.flow) &&
  value.flow.every(
    (step) => isRecord(step) && isString(step.label) && isString(step.detail),
  ) &&
  isRecord(value.example) &&
  isString(value.example.question) &&
  isStringArray(value.example.steps) &&
  isString(value.example.answer)

const isCheatSheetRecord = (value: unknown): value is CheatSheetRecord =>
  isRecord(value) &&
  hasStudioMeta(value) &&
  hasOptionalMeta(value) &&
  (hasHtmlArtifact(value) || isLegacyCheatSheetData(value.data))

const isVisualRecord = (value: unknown): value is VisualRecord =>
  isRecord(value) &&
  hasStudioMeta(value) &&
  hasOptionalMeta(value) &&
  isOneOf(value.mode, VISUAL_MODES) &&
  (hasHtmlArtifact(value) || isLegacyVisualData(value.data))

const isFlashcardCard = (value: unknown): boolean =>
  isRecord(value) &&
  isString(value.question) &&
  isString(value.answer) &&
  (value.hint === undefined || isString(value.hint)) &&
  (value.tag === undefined || isString(value.tag))

const isFlashcardDeckRecord = (value: unknown): value is FlashcardDeckRecord =>
  isRecord(value) &&
  hasStudioMeta(value) &&
  isString(value.description) &&
  Array.isArray(value.cards) &&
  value.cards.length >= 1 &&
  value.cards.length <= LIMITS.flashcardCount.max &&
  value.cards.every(isFlashcardCard)

/** Serialises every table into a download-ready JSON backup blob. */
export async function exportAll(): Promise<Blob> {
  const snapshot = await withStorage<NiniExport | null>(async () => {
    // One read transaction keeps the snapshot consistent while chat or quiz
    // writes land in other tabs.
    const tables = await db.transaction(
      'r',
      [
        db.notebooks,
        db.threads,
        db.messages,
        db.docs,
        db.chunks,
        db.personas,
        db.quizzes,
        db.soul,
        db.memories,
        db.learnNotes,
        db.concepts,
        db.progress,
        db.studioFolders,
        db.games,
        db.cheatsheets,
        db.visuals,
        db.flashcards,
      ],
      async (): Promise<NiniExportTables> => {
        const [
          notebooks,
          threads,
          messages,
          docs,
          chunks,
          personas,
          quizzes,
          soul,
          memories,
          learnNotes,
          concepts,
          progress,
          studioFolders,
          games,
          cheatsheets,
          visuals,
          flashcards,
        ] = await Promise.all([
          db.notebooks.toArray(),
          db.threads.toArray(),
          db.messages.toArray(),
          db.docs.toArray(),
          db.chunks.toArray(),
          db.personas.toArray(),
          db.quizzes.toArray(),
          db.soul.toArray(),
          db.memories.toArray(),
          db.learnNotes.toArray(),
          db.concepts.toArray(),
          db.progress.toArray(),
          db.studioFolders.toArray(),
          db.games.toArray(),
          db.cheatsheets.toArray(),
          db.visuals.toArray(),
          db.flashcards.toArray(),
        ])
        return {
          notebooks,
          threads,
          messages,
          docs,
          chunks,
          personas,
          quizzes,
          soul,
          memories,
          learnNotes,
          concepts,
          progress,
          studioFolders,
          games,
          cheatsheets,
          visuals,
          flashcards,
        }
      },
    )
    return {
      schemaVersion: DATA_SCHEMA_VERSION,
      exportedAt: Date.now(),
      tables,
    }
  }, null)
  if (!snapshot) throw new DataError('read-failed', copy.data.exportFailed)
  return new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
}

function readTable<T>(
  tables: Record<string, unknown>,
  name: ExportTableName,
  guard: (value: unknown) => value is T,
): T[] {
  const raw = tables[name]
  if (raw === undefined) return []
  if (!Array.isArray(raw)) {
    throw new DataError('invalid-format', copy.data.importInvalidFormat)
  }
  const items: T[] = []
  for (const item of raw) {
    if (!guard(item)) {
      throw new DataError('invalid-format', copy.data.importInvalidFormat)
    }
    items.push(item)
  }
  return items
}

function parseImportTables(rawTables: Record<string, unknown>): NiniExportTables {
  return {
    notebooks: readTable(rawTables, 'notebooks', isNotebook),
    threads: readTable(rawTables, 'threads', isThread),
    messages: readTable(rawTables, 'messages', isStoredMessage),
    docs: readTable(rawTables, 'docs', isStudyDoc),
    chunks: readTable(rawTables, 'chunks', isDocChunk),
    personas: readTable(rawTables, 'personas', isPersona),
    quizzes: readTable(rawTables, 'quizzes', isQuizRecord),
    soul: readTable(rawTables, 'soul', isStoredSoul),
    memories: readTable(rawTables, 'memories', isMemoryItem),
    learnNotes: readTable(rawTables, 'learnNotes', isLearnNote),
    concepts: readTable(rawTables, 'concepts', isConceptRecord),
    progress: readTable(rawTables, 'progress', isProgressEvent),
    studioFolders: readTable(rawTables, 'studioFolders', isStudioFolder),
    games: readTable(rawTables, 'games', isGameRecord),
    cheatsheets: readTable(rawTables, 'cheatsheets', isCheatSheetRecord),
    visuals: readTable(rawTables, 'visuals', isVisualRecord),
    flashcards: readTable(rawTables, 'flashcards', isFlashcardDeckRecord),
  }
}

/** Validates a backup file and merges it by primary key (upsert, nothing deleted). */
export async function importAll(file: File): Promise<ImportSummary> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new DataError('invalid-format', copy.data.importTooLarge)
  }
  let text: string
  try {
    text = await file.text()
  } catch {
    throw new DataError('read-failed', copy.data.importReadFailed)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new DataError('invalid-json', copy.data.importInvalidJson)
  }
  if (!isRecord(parsed)) {
    throw new DataError('invalid-format', copy.data.importInvalidFormat)
  }
  if (parsed.schemaVersion !== DATA_SCHEMA_VERSION) {
    if (isNumber(parsed.schemaVersion)) {
      throw new DataError('unsupported-version', copy.data.importUnsupportedVersion)
    }
    throw new DataError('invalid-format', copy.data.importInvalidFormat)
  }
  if (!isRecord(parsed.tables)) {
    throw new DataError('invalid-format', copy.data.importInvalidFormat)
  }
  const tables = parseImportTables(parsed.tables)

  const saved = await persist(async () => {
    await db.transaction(
      'rw',
      [
        db.notebooks,
        db.threads,
        db.messages,
        db.docs,
        db.chunks,
        db.personas,
        db.quizzes,
        db.soul,
        db.memories,
        db.learnNotes,
        db.concepts,
        db.progress,
        db.studioFolders,
        db.games,
        db.cheatsheets,
        db.visuals,
        db.flashcards,
      ],
      async () => {
        if (tables.notebooks.length > 0) await db.notebooks.bulkPut(tables.notebooks)
        if (tables.threads.length > 0) await db.threads.bulkPut(tables.threads)
        if (tables.messages.length > 0) await db.messages.bulkPut(tables.messages)
        if (tables.docs.length > 0) await db.docs.bulkPut(tables.docs)
        if (tables.chunks.length > 0) await db.chunks.bulkPut(tables.chunks)
        if (tables.personas.length > 0) await db.personas.bulkPut(tables.personas)
        if (tables.quizzes.length > 0) await db.quizzes.bulkPut(tables.quizzes)
        if (tables.soul.length > 0) await db.soul.bulkPut(tables.soul)
        if (tables.memories.length > 0) await db.memories.bulkPut(tables.memories)
        if (tables.learnNotes.length > 0) await db.learnNotes.bulkPut(tables.learnNotes)
        if (tables.concepts.length > 0) await db.concepts.bulkPut(tables.concepts)
        if (tables.progress.length > 0) await db.progress.bulkPut(tables.progress)
        if (tables.studioFolders.length > 0) await db.studioFolders.bulkPut(tables.studioFolders)
        if (tables.games.length > 0) await db.games.bulkPut(tables.games)
        if (tables.cheatsheets.length > 0) await db.cheatsheets.bulkPut(tables.cheatsheets)
        if (tables.visuals.length > 0) await db.visuals.bulkPut(tables.visuals)
        if (tables.flashcards.length > 0) await db.flashcards.bulkPut(tables.flashcards)
      },
    )
  })
  if (!saved) throw new DataError('write-failed', copy.data.importSaveFailed)

  return {
    schemaVersion: DATA_SCHEMA_VERSION,
    importedAt: Date.now(),
    counts: {
      notebooks: tables.notebooks.length,
      threads: tables.threads.length,
      messages: tables.messages.length,
      docs: tables.docs.length,
      chunks: tables.chunks.length,
      personas: tables.personas.length,
      quizzes: tables.quizzes.length,
      soul: tables.soul.length,
      memories: tables.memories.length,
      learnNotes: tables.learnNotes.length,
      concepts: tables.concepts.length,
      progress: tables.progress.length,
      studioFolders: tables.studioFolders.length,
      games: tables.games.length,
      cheatsheets: tables.cheatsheets.length,
      visuals: tables.visuals.length,
      flashcards: tables.flashcards.length,
    },
  }
}

/** Clears every table. Used by Settings › Data & privacy and verification. */
export async function wipeAll(): Promise<boolean> {
  return persist(async () => {
    await db.transaction(
      'rw',
      [
        db.notebooks,
        db.threads,
        db.messages,
        db.docs,
        db.chunks,
        db.personas,
        db.quizzes,
        db.soul,
        db.memories,
        db.learnNotes,
        db.concepts,
        db.progress,
        db.studioFolders,
        db.games,
        db.cheatsheets,
        db.visuals,
        db.flashcards,
        db.voiceClips,
      ],
      async () => {
        await db.notebooks.clear()
        await db.threads.clear()
        await db.messages.clear()
        await db.docs.clear()
        await db.chunks.clear()
        await db.personas.clear()
        await db.quizzes.clear()
        await db.soul.clear()
        await db.memories.clear()
        await db.learnNotes.clear()
        await db.concepts.clear()
        await db.progress.clear()
        await db.studioFolders.clear()
        await db.games.clear()
        await db.cheatsheets.clear()
        await db.visuals.clear()
        await db.flashcards.clear()
        await db.voiceClips.clear()
      },
    )
  })
}
