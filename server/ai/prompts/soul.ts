// server/ai/prompts/soul.ts, L2 learner soul block (docs/ai-engineering §6.5), optional folder brief and L3 thread memory
// Profile, memory and thread-memory text are untrusted: sanitised before entering the prompt.
import { LIMITS } from '../../../shared/limits.ts'
import type {
  HinglishMix,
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

// L0 used to interpolate these into the static core rules, which made even the
// first tokens persona/soul-specific. They now live in the rarely changing L2
// profile block so L0 stays byte-identical across every learner and turn.
const SARCASTIC_DESCRIPTIONS: Record<0 | 1 | 2 | 3 | 4 | 5, string> = {
  0: 'zero sarcasm, purely kind and clear',
  1: 'a gentle wink now and then',
  2: 'light teasing',
  3: 'regular playful roasting',
  4: 'sharp, witty roasting',
  5: 'full roast mode, still kind underneath',
}

const HINGLISH_DESCRIPTIONS: Record<HinglishMix, string> = {
  'hindi-heavy': 'mostly Hindi words, English for technical terms',
  balanced: 'roughly half-half',
  'english-heavy': 'mostly English with Hindi flavour words',
}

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

/**
 * L2 learner profile (stable per settings edit). Selected memories and shaky
 * concepts are rendered separately in L5 (`buildTurnMemoriesBlock`) so the
 * system prefix never changes when this turn picks different memories.
 */
export function buildSoulBlock(payload: SoulPayload, personaSarcasm = 3): string {
  const profile = payload.profile
  if (!profile) return NO_PROFILE_BLOCK

  const name = sanitiseUntrusted(profile.name, LIMITS.soul.name)
  const lines = ['<learner_soul>', addressLine(profile, name), stageLine(profile)]
  lines.push(
    `Learns best with: ${LEARN_STYLE_LABELS[profile.learnStyle]} · Language: ${profile.hinglish} Hinglish (${HINGLISH_DESCRIPTIONS[profile.hinglish]})`,
  )

  const interests = sanitiseList(profile.interests, LIMITS.soul.listItems, LIMITS.soul.examGoal)
  if (interests.length > 0) lines.push(`Use these worlds for analogies: ${interests.join(', ')}`)

  const strong = sanitiseList(profile.strongSubjects, LIMITS.soul.listItems, LIMITS.soul.examGoal)
  const scary = sanitiseList(profile.scarySubjects, LIMITS.soul.listItems, LIMITS.soul.examGoal)
  const subjects: string[] = []
  if (strong.length > 0) subjects.push(`Strong in: ${strong.join(', ')}`)
  if (scary.length > 0) subjects.push(`Scared of: ${scary.join(', ')}`)
  if (subjects.length > 0) lines.push(subjects.join(' · '))

  // Effective sarcasm = min(character sarcasm, learner roast tolerance); this
  // used to rewrite L0, now it changes only this rarely edited block.
  const roastLevel = profile.roastLevel ?? 3
  const effectiveSarcasm = Math.min(personaSarcasm, roastLevel) as 0 | 1 | 2 | 3 | 4 | 5
  lines.push(
    `Roast tolerance: ${roastLevel}/5 · Sarcasm level: ${effectiveSarcasm}/5 (${SARCASTIC_DESCRIPTIONS[effectiveSarcasm]})`,
  )
  lines.push('</learner_soul>')
  return lines.join('\n')
}

/**
 * L5 per-turn learner memories block (volatile suffix). Contains only the
 * memories/concepts selected for this turn and survives in `<turn_context>` at
 * the end of the last user message instead of mutating the cached system prompt.
 */
export function buildTurnMemoriesBlock(payload: SoulPayload): string {
  const memoryLines = payload.memories
    .slice(0, LIMITS.memory.maxItems)
    .map((memory) => ({
      kind: memory.kind,
      text: sanitiseUntrusted(memory.text, LIMITS.memory.text),
    }))
    .filter((memory) => memory.text.length > 0)
    .map((memory) => `- (${memory.kind}) ${memory.text}`)

  const struggles = sanitiseList(payload.struggles, STRUGGLES_MAX, LIMITS.soul.examGoal)
  if (memoryLines.length === 0 && struggles.length === 0) return ''

  const lines = [
    '<learner_memories>',
    "Selected for this turn from the learner's saved notes. Follow preferences when they fit; the latest message, safety rules and tone rules always win.",
  ]
  if (struggles.length > 0) lines.push(`Currently shaky on: ${struggles.join(', ')}`)
  if (memoryLines.length > 0) lines.push('Things you remember about them:', ...memoryLines)
  lines.push('</learner_memories>')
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
