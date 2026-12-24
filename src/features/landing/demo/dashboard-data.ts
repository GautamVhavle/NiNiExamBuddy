// Dashboard demo data and pure helpers for the landing hero. All user-facing
// strings live in `copy.landing.dashboard`; this file only wires structure,
// personas, folder colours and keyword-aware scripted replies.
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { copy } from '@/copy'
import type { NotebookColorIndex } from '@/lib/notebook-style'

export type DemoThreadId = keyof typeof copy.landing.dashboard.threads
export type DemoFolderId = 'physics' | 'maths' | 'exam'
export type DemoTopicId = keyof typeof copy.landing.dashboard.replies.topics

export type DemoMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  personaId?: string
  time?: string
}

export type DemoThreadMeta = {
  folderId: DemoFolderId | null
  personaId: string
  topic: DemoTopicId
  pinned?: boolean
}

export const DEMO_FOLDERS: readonly {
  id: DemoFolderId
  icon: string
  colorIndex: NotebookColorIndex
  threadIds: readonly DemoThreadId[]
}[] = [
  {
    id: 'physics',
    icon: 'atom',
    colorIndex: 0,
    threadIds: ['newton', 'gravitation', 'ohm'],
  },
  {
    id: 'maths',
    icon: 'calculator',
    colorIndex: 1,
    threadIds: ['trig', 'integration'],
  },
  {
    id: 'exam',
    icon: 'graduation',
    colorIndex: 2,
    threadIds: ['examPlan', 'lastNight'],
  },
]

export const DEMO_THREAD_META: Record<DemoThreadId, DemoThreadMeta> = {
  newton: { folderId: 'physics', personaId: 'nini', topic: 'newton', pinned: true },
  gravitation: { folderId: 'physics', personaId: 'kota-bhaiya', topic: 'gravitation' },
  ohm: { folderId: 'physics', personaId: 'sharma-ji-ka-beta', topic: 'ohm' },
  trig: { folderId: 'maths', personaId: 'nini', topic: 'trig' },
  integration: { folderId: 'maths', personaId: 'jugaadu-senior', topic: 'integration' },
  examPlan: { folderId: 'exam', personaId: 'kota-bhaiya', topic: 'exam' },
  lastNight: { folderId: 'exam', personaId: 'jugaadu-senior', topic: 'exam' },
  photosynthesis: { folderId: null, personaId: 'dadi', topic: 'photosynthesis' },
  thermodynamics: { folderId: null, personaId: 'filmy-bhai', topic: 'thermodynamics' },
}

export const DEMO_RECENT_ORDER: readonly DemoThreadId[] = [
  'photosynthesis',
  'thermodynamics',
]

export const DEMO_THREAD_ORDER: readonly DemoThreadId[] = [
  'newton',
  'gravitation',
  'ohm',
  'trig',
  'integration',
  'examPlan',
  'lastNight',
  'photosynthesis',
  'thermodynamics',
]

const PERSONA_BY_ID = new Map(BUILT_IN_PERSONAS.map((persona) => [persona.id, persona]))

export function demoPersonaById(id: string): PersonaConfig {
  return PERSONA_BY_ID.get(id) ?? PERSONA_BY_ID.get(DEFAULT_PERSONA_ID) ?? BUILT_IN_PERSONAS[0]
}

export function threadTitle(id: DemoThreadId): string {
  return copy.landing.dashboard.threads[id].title
}

export function threadSuggestions(id: DemoThreadId): readonly string[] {
  return copy.landing.dashboard.threads[id].suggestions
}

export function initialDemoMessages(id: DemoThreadId): DemoMessage[] {
  const source = copy.landing.dashboard.threads[id].messages as readonly {
    role: 'user' | 'assistant'
    text: string
    time?: string
  }[]
  return source.map((message, index) => ({
    id: `${id}:${index}`,
    role: message.role,
    text: message.text,
    time: message.time,
    personaId:
      message.role === 'assistant' ? DEMO_THREAD_META[id].personaId : undefined,
  }))
}

export function initialDemoMessagesMap(): Record<DemoThreadId, DemoMessage[]> {
  const map = {} as Record<DemoThreadId, DemoMessage[]>
  for (const id of DEMO_THREAD_ORDER) map[id] = initialDemoMessages(id)
  return map
}

export function folderAccentIndex(folderId: DemoFolderId | null): NotebookColorIndex | undefined {
  if (!folderId) return undefined
  return DEMO_FOLDERS.find((folder) => folder.id === folderId)?.colorIndex
}

function detectTopic(lower: string): DemoTopicId | null {
  if (/\b(quiz|mcq|mcqs|test)\b/.test(lower)) return null
  if (/\b(newton|third law|action|reaction|skateboard)\b/.test(lower)) return 'newton'
  if (/\b(photosynth\w*|chloroplast|calvin|glucose|stomata)\b/.test(lower)) {
    return 'photosynthesis'
  }
  if (/\b(ohm|voltage|current|resistan\w*|series|parallel)\b/.test(lower)) return 'ohm'
  if (/\b(trig\w*|sin|cos|tan|theta|identit\w*|pythagoras)\b/.test(lower)) return 'trig'
  if (/\b(integrat\w*|calculus|ilate|substitution)\b/.test(lower)) return 'integration'
  if (/\b(thermo\w*|entropy|internal energy|first law)\b/.test(lower)) {
    return 'thermodynamics'
  }
  if (/\b(gravit\w*|gravity|planet)\b/.test(lower)) return 'gravitation'
  if (/\b(exam|plan|timetable|revision|mock|jee|neet|pyq|last.?night)\b/.test(lower)) {
    return 'exam'
  }
  return null
}

export function pickDemoReply(input: {
  threadId: DemoThreadId | null
  text: string
  hasAttachment?: boolean
  seed?: number
}): string {
  const replies = copy.landing.dashboard.replies
  if (input.hasAttachment) return replies.attachment

  const lower = input.text.toLowerCase()
  if (/\b(quiz|mcq|mcqs|test)\b/.test(lower)) return replies.quiz

  const topic =
    detectTopic(lower) ??
    (input.threadId ? DEMO_THREAD_META[input.threadId].topic : null)
  if (!topic) {
    const pool = replies.fallback
    return pool[(input.seed ?? 0) % pool.length] ?? pool[0]
  }
  const pool = replies.topics[topic]
  return pool[(input.seed ?? 0) % pool.length] ?? pool[0]
}

export function threadMatchesQuery(id: DemoThreadId, query: string): boolean {
  const lower = query.trim().toLowerCase()
  if (!lower) return true
  const title = threadTitle(id).toLowerCase()
  const meta = DEMO_THREAD_META[id]
  const folderName = meta.folderId
    ? copy.landing.dashboard.folderNames[meta.folderId].toLowerCase()
    : ''
  return title.includes(lower) || folderName.includes(lower)
}

const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
})

export function demoNowLabel(): string {
  return TIME_FORMAT.format(new Date())
}

export function makeDraftTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= 28) return clean
  return `${clean.slice(0, 27).trimEnd()}…`
}
