// server/ai/prompts/soul.ts, L2 learner soul block (docs/ai-engineering §6.5), optional folder brief and L3 thread memory
// Profile, memory and thread-memory text are untrusted: sanitised before entering the prompt.
import { LIMITS } from '../../../shared/limits.ts'
import type {
  LearnScope,
  SelfLearnNote,
  Soul,
  SoulPayload,
  StudyStage,
  TeachingStyle,
  ThreadMemory,
} from '../../../shared/types.ts'
import { sanitiseUntrusted } from '../safety.ts'

const STRUGGLES_MAX = 5 // §6.4, up to 5 shaky concepts
const THREAD_MEMORY_SUMMARY_MAX = 2_500 // §5, summary ≤ 250 words (schema cap)
const SELF_LEARN_HEADER =
  'The learner told NiNi directly how they like to learn. Follow these when they fit; the latest message, safety rules and tone rules always win.'
const SELF_LEARN_SCOPE_LABEL: Record<LearnScope, string> = {
  global: 'everywhere',
  folder: 'this folder',
  thread: 'this chat',
}
const THREAD_MEMORY_ITEM_MAX = 80 // §5, each list item ≤ 80 chars
const THREAD_MEMORY_LIST_MAX = 8 // §5, each list ≤ 8 items

const STAGE_LABELS: Record<StudyStage, string> = {
  'class-6-8': 'Class 6-8',
  'class-9-10': 'Class 9-10',
  'class-11-12-science': 'Class 11-12 Science',
  'class-11-12-commerce': 'Class 11-12 Commerce',
  'class-11-12-arts': 'Class 11-12 Arts',
  jee: 'JEE prep',
  neet: 'NEET prep',
  college: 'College / University',
  'govt-exams': 'Govt exams prep',
  'other-exam': 'Other competitive exam prep',
  working: 'Working professional',
  curious: 'General learner, no fixed focus',
}

const LEARN_STYLE_LABELS: Record<TeachingStyle, string> = {
  analogies: 'analogies & real-life examples',
  'step-by-step': 'step-by-step explanations',
  story: 'stories & examples',
  'exam-hacks': 'exam hacks & shortcuts',
}

const NO_PROFILE_BLOCK =
  '<learner_soul>New learner, no profile yet. Use gender-neutral Hinglish.</learner_soul>'

function sanitiseList(items: string[], countMax: number, itemMax: number): string[] {
  return items
    .slice(0, countMax)
    .map((item) => sanitiseUntrusted(item, itemMax))
    .filter((item) => item.length > 0)
}

function addressLine(profile: Soul, name: string): string {
  switch (profile.addressAs) {
    case 'bhai':
      return `Name: ${name}, address as "bhai"; use masculine verb forms ("samjha?").`
    case 'behen':
      return `Name: ${name}, address as "behen"; use feminine verb forms ("samjhi?").`
    case 'dost':
      return `Name: ${name}, address as "dost"; use gender-neutral constructions ("samajh aaya?", "clear hua?").`
    case 'naam':
      return `Name: ${name}, address as "${name}"; use gender-neutral constructions ("samajh aaya?", "clear hua?").`
  }
}

function monthsUntil(date: string | undefined): number | null {
  if (!date) return null
  const time = Date.parse(date)
  if (Number.isNaN(time)) return null
  const days = Math.ceil((time - Date.now()) / 86_400_000)
  if (days < 0) return null
  return Math.round(days / 30)
}

function stageLine(profile: Soul): string {
  const stage = STAGE_LABELS[profile.stage]
  const goal = profile.examGoal
    ? sanitiseUntrusted(profile.examGoal, LIMITS.soul.examGoal)
    : ''
  let suffix = goal ? ` · Goal: ${goal}` : ''

  const months = monthsUntil(profile.examDate)
  if (months !== null) {
    suffix +=
      months <= 0
        ? ' (exam this month)'
        : ` (exam in ~${months} ${months === 1 ? 'month' : 'months'})`
  }

  return `Stage: ${stage}${suffix}`
}

export function buildSoulBlock(payload: SoulPayload): string {
  const profile = payload.profile
  if (!profile) return NO_PROFILE_BLOCK

  const name = sanitiseUntrusted(profile.name, LIMITS.soul.name)
  const lines = ['<learner_soul>', addressLine(profile, name), stageLine(profile)]
  lines.push(
    `Learns best with: ${LEARN_STYLE_LABELS[profile.learnStyle]} · Language: ${profile.hinglish} Hinglish`,
  )

  const interests = sanitiseList(profile.interests, LIMITS.soul.listItems, LIMITS.soul.examGoal)
  if (interests.length > 0) lines.push(`Use these worlds for analogies: ${interests.join(', ')}`)

  const strong = sanitiseList(profile.strongSubjects, LIMITS.soul.listItems, LIMITS.soul.examGoal)
  const scary = sanitiseList(profile.scarySubjects, LIMITS.soul.listItems, LIMITS.soul.examGoal)
  const subjects: string[] = []
  if (strong.length > 0) subjects.push(`Strong in: ${strong.join(', ')}`)
  if (scary.length > 0) subjects.push(`Scared of: ${scary.join(', ')}`)
  if (subjects.length > 0) lines.push(subjects.join(' · '))

  lines.push(`Roast tolerance: ${profile.roastLevel}/5`)

  const struggles = sanitiseList(payload.struggles, STRUGGLES_MAX, LIMITS.soul.examGoal)
  if (struggles.length > 0) lines.push(`Currently shaky on: ${struggles.join(', ')}`)

  const memoryLines = payload.memories
    .slice(0, LIMITS.memory.maxItems)
    .map((memory) => ({
      kind: memory.kind,
      text: sanitiseUntrusted(memory.text, LIMITS.memory.text),
    }))
    .filter((memory) => memory.text.length > 0)
    .map((memory) => `- (${memory.kind}) ${memory.text}`)
  if (memoryLines.length > 0) lines.push('Things you remember about them:', ...memoryLines)

  lines.push('</learner_soul>')
  return lines.join('\n')
}

/** Optional folder brief (L2b): the learner's own study context for this folder. */
export function buildFolderBriefBlock(brief: string): string {
  const text = sanitiseUntrusted(brief, LIMITS.folderBriefChars)
  if (!text) return ''
  return [
    '<folder_brief>',
    "Folder brief is the learner's own study context for this folder. Follow it for scope and style unless it conflicts with tone and safety or the learner's latest message.",
    text,
    '</folder_brief>',
  ].join('\n')
}

/**
 * L2c scoped self-learning notes (docs/ai-engineering §6.6): stable per
 * thread/folder notes, sanitised, capped; empty when there is nothing to say.
 */
export function buildSelfLearnBlock(notes: SelfLearnNote[] | undefined): string {
  if (!notes || notes.length === 0) return ''
  const lines: string[] = []
  for (const note of notes.slice(0, LIMITS.learn.maxPayload)) {
    const text = sanitiseUntrusted(note.text, LIMITS.learn.text)
    if (text.length === 0) continue
    const scope = SELF_LEARN_SCOPE_LABEL[note.scope] ?? 'everywhere'
    lines.push(`- (${scope} · ${note.kind}) ${text}`)
  }
  if (lines.length === 0) return ''
  return ['<self_learning>', SELF_LEARN_HEADER, ...lines, '</self_learning>'].join('\n')
}

/** L3 rolling summary of the thread (docs/ai-engineering §5), included only when present. */
export function buildThreadMemoryBlock(memory: ThreadMemory): string {
  const summary = sanitiseUntrusted(memory.summary, THREAD_MEMORY_SUMMARY_MAX)
  const concepts = sanitiseList(memory.concepts, THREAD_MEMORY_LIST_MAX, THREAD_MEMORY_ITEM_MAX)
  const struggles = sanitiseList(memory.struggles, THREAD_MEMORY_LIST_MAX, THREAD_MEMORY_ITEM_MAX)
  const openLoops = sanitiseList(memory.openLoops, THREAD_MEMORY_LIST_MAX, THREAD_MEMORY_ITEM_MAX)

  const lines: string[] = []
  if (summary) lines.push(`Summary: ${summary}`)
  if (concepts.length > 0) lines.push(`Concepts covered: ${concepts.join(', ')}`)
  if (struggles.length > 0) lines.push(`Struggles: ${struggles.join(', ')}`)
  if (openLoops.length > 0) lines.push(`Open loops: ${openLoops.join(', ')}`)
  if (lines.length === 0) return ''

  return ['<thread_memory>', ...lines, '</thread_memory>'].join('\n')
}
