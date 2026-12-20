// src/features/soul/onboarding-steps.ts, typed "Pehle intro" step config.
// Copy lives in src/copy (docs/copy-deck.md Onboarding); subject / interest
// option names are data constants seeded from the task spec.
import { LIMITS } from '@shared/limits'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { HinglishMix, Soul, StudyStage, TeachingStyle } from '@shared/types'
import { copy } from '@/copy'

export type OnboardingStepId =
  | 'name'
  | 'stage'
  | 'scary'
  | 'strong'
  | 'interests'
  | 'style'
  | 'vibe'
  | 'goal'
  | 'buddy'

export type RoastLevel = Soul['roastLevel']
export type AddressAs = Soul['addressAs']
export type ListKey = 'scarySubjects' | 'strongSubjects' | 'interests'

export type OnboardingDraft = {
  name: string
  addressAs: AddressAs | null
  stage: StudyStage | null
  scarySubjects: string[]
  strongSubjects: string[]
  interests: string[]
  learnStyle: TeachingStyle | null
  hinglish: HinglishMix
  roastLevel: RoastLevel
  examGoal: string
  examDate: string
  personaId: string
}

/** Where a validation message belongs: the step id, its address group, or the save button. */
export type StepErrorField = OnboardingStepId | 'address' | 'general'

/** One line of copy with a masti version and a plain, joke-free Seedha version. */
export type ToneText = { readonly masti: string; readonly seedha: string }

/** One validation failure: message under its control group, short nudge in NiNi's bubble. */
export type StepError = {
  field: StepErrorField
  message: string
  nudge: ToneText
}

export type AddressOption = {
  value: AddressAs
  label: string
  description: string
}

export type StageOption = {
  value: StudyStage
  label: string
}

export type InterestOption = {
  value: string
}

export type StyleOption = {
  value: TeachingStyle
  label: string
  demo: string
}

export type HinglishOption = {
  value: HinglishMix
  label: string
  sample: string
}

type BaseStep = {
  id: OnboardingStepId
  /** The question NiNi asks, in the speech bubble (Figtree 600). */
  question: string
  /** NiNi's aside under the question (Kalam): masti line plus a plain Seedha line. */
  aside: ToneText
  validate: (draft: OnboardingDraft) => StepError | null
}

export type NameStep = BaseStep & {
  id: 'name'
  kind: 'name'
  maxLength: number
  placeholder: string
  hint: string
  privacy: string
  nameLabel: string
  addressLabel: string
  addressHint: string
  options: readonly AddressOption[]
}

export type StageStep = BaseStep & {
  id: 'stage'
  kind: 'stage'
  options: readonly StageOption[]
}

export type SubjectStep = BaseStep & {
  id: 'scary' | 'strong'
  kind: 'scary' | 'strong'
  listKey: 'scarySubjects' | 'strongSubjects'
  hint: string
  generalNote?: string
  excludedNote?: string
  customPlaceholder: string
  customAria: string
  addLabel: string
}

export type InterestsStep = BaseStep & {
  id: 'interests'
  kind: 'interests'
  hint: string
  options: readonly InterestOption[]
  customPlaceholder: string
  customAria: string
  addLabel: string
}

export type StyleStep = BaseStep & {
  id: 'style'
  kind: 'style'
  options: readonly StyleOption[]
}

export type VibeStep = BaseStep & {
  id: 'vibe'
  kind: 'vibe'
  hinglishQuestion: string
  hinglishOptions: readonly HinglishOption[]
  roastQuestion: string
  roastLabels: readonly string[]
  roastSamples: readonly string[]
  roastEmojis: readonly string[]
  roastSliderAria: string
}

export type GoalStep = BaseStep & {
  id: 'goal'
  kind: 'goal'
  goalLabel: string
  goalHint: string
  goalPlaceholder: string
  monthLabel: string
  monthHint: string
  maxGoalLength: number
}

export type BuddyStep = BaseStep & {
  id: 'buddy'
  kind: 'buddy'
  greetingLabel: string
}

export type OnboardingStep =
  | NameStep
  | StageStep
  | SubjectStep
  | InterestsStep
  | StyleStep
  | VibeStep
  | GoalStep
  | BuddyStep

export type OnboardingErrorKey = keyof typeof copy.onboarding.errors

/** Builds the error + bubble nudge pair for one validation key. */
export function onboardingError(field: StepErrorField, key: OnboardingErrorKey): StepError {
  const vars: Record<string, string> =
    key === 'listMax'
      ? { max: String(LIMITS.soul.listItems) }
      : key === 'customTooLong'
        ? { max: String(LIMITS.soul.examGoal) }
        : {}
  const fill = (text: string) =>
    Object.entries(vars).reduce((out, [name, value]) => out.replace(`{${name}}`, value), text)
  const nudge = copy.onboarding.nudges[key]
  return {
    field,
    message: fill(copy.onboarding.errors[key]),
    nudge: { masti: fill(nudge.masti), seedha: fill(nudge.seedha) },
  }
}

/** Sensible Indian curriculum subject lists per stage (task 7.3). */
export const SUBJECTS_BY_STAGE: Record<StudyStage, readonly string[]> = {
  'class-6-8': ['Maths', 'Science', 'English', 'Hindi', 'Social Science', 'Sanskrit', 'Computer'],
  'class-9-10': ['Maths', 'Science', 'English', 'Hindi', 'Social Science', 'Sanskrit', 'Computer'],
  'class-11-12-science': ['Physics', 'Chemistry', 'Maths', 'Biology', 'Computer Science', 'English'],
  'class-11-12-commerce': [
    'Accountancy',
    'Business Studies',
    'Economics',
    'Maths',
    'English',
    'Informatics Practices',
  ],
  'class-11-12-arts': [
    'History',
    'Political Science',
    'Geography',
    'Economics',
    'English',
    'Psychology',
    'Sociology',
  ],
  jee: [
    'Physics',
    'Chemistry',
    'Maths',
    'Organic Chemistry',
    'Physical Chemistry',
    'Mechanics',
    'Calculus',
    'Coordinate Geometry',
  ],
  neet: [
    'Physics',
    'Chemistry',
    'Biology',
    'Botany',
    'Zoology',
    'Organic Chemistry',
    'Human Physiology',
  ],
  college: [
    'Maths',
    'Statistics',
    'Economics',
    'Computer Science',
    'Electronics',
    'Mechanics',
    'Accountancy',
    'Management',
    'English',
  ],
  'govt-exams': [
    'Quantitative Aptitude',
    'Reasoning',
    'English',
    'General Awareness',
    'Current Affairs',
    'History',
    'Polity',
    'Geography',
    'Economics',
  ],
  'other-exam': [
    'Quantitative Aptitude',
    'Logical Reasoning',
    'Data Interpretation',
    'Verbal Ability',
    'General Awareness',
    'Current Affairs',
    'Maths',
    'English',
  ],
  working: [
    'DSA',
    'System Design',
    'Maths',
    'Statistics',
    'SQL',
    'AI/ML',
    'Excel',
    'Communication',
    'Finance',
    'Management',
  ],
  curious: [
    'Maths',
    'Science',
    'History',
    'Geography',
    'Economics',
    'Computer Science',
    'Psychology',
    'Finance',
    'AI/ML',
    'Philosophy',
  ],
}

const ADDRESS_ORDER: readonly AddressAs[] = ['bhai', 'behen', 'dost', 'naam']
const STYLE_ORDER: readonly TeachingStyle[] = [
  'analogies',
  'step-by-step',
  'story',
  'exam-hacks',
]
const HINGLISH_ORDER: readonly HinglishMix[] = ['hindi-heavy', 'balanced', 'english-heavy']
/** Stage order as shown on the cards (12 options, 2 cols phone / 3 desktop). */
const STAGE_ORDER: readonly StudyStage[] = [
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
]

export const INTEREST_OPTIONS: readonly InterestOption[] = [
  'Cricket',
  'Bollywood',
  'Anime',
  'Gaming',
  'Music',
  'K-drama',
  'Food',
  'Memes',
  'Football',
  'Tech',
  'Fashion',
  'Travel',
].map((value) => ({ value }))

export const ADDRESS_OPTIONS: readonly AddressOption[] = ADDRESS_ORDER.map((value) => ({
  value,
  label: copy.onboarding.addressOptions[value].label,
  description: copy.onboarding.addressOptions[value].description,
}))

export const STAGE_OPTIONS: readonly StageOption[] = STAGE_ORDER.map((value) => ({
  value,
  label: copy.onboarding.stageOptions[value].label,
}))

export const STYLE_OPTIONS: readonly StyleOption[] = STYLE_ORDER.map((value) => ({
  value,
  label: copy.onboarding.styleOptions[value].label,
  demo: copy.onboarding.styleOptions[value].demo,
}))

export const HINGLISH_OPTIONS: readonly HinglishOption[] = HINGLISH_ORDER.map((value) => ({
  value,
  label: copy.onboarding.hinglishOptions[value].label,
  sample: copy.onboarding.hinglishOptions[value].sample,
}))

/** Subject chips for a stage; falls back to the middle-school list before a stage is picked. */
export function subjectsForStage(stage: StudyStage | null): readonly string[] {
  return SUBJECTS_BY_STAGE[stage ?? 'class-9-10']
}

export function clampRoastLevel(value: number): RoastLevel {
  const rounded = Math.round(value)
  if (rounded <= 0) return 0
  if (rounded >= 5) return 5
  return rounded as RoastLevel
}

function cleanList(items: readonly string[] | undefined): string[] {
  const out: string[] = []
  for (const raw of items ?? []) {
    if (typeof raw !== 'string') continue
    const value = raw.trim().replace(/\s+/g, ' ').slice(0, LIMITS.soul.examGoal)
    if (!value) continue
    if (out.some((item) => item.toLowerCase() === value.toLowerCase())) continue
    out.push(value)
    if (out.length >= LIMITS.soul.listItems) break
  }
  return out
}

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    id: 'name',
    kind: 'name',
    question: copy.onboarding.questions.name,
    aside: copy.onboarding.asides.name,
    maxLength: LIMITS.soul.name,
    placeholder: copy.onboarding.placeholders.name,
    hint: copy.onboarding.hints.name,
    privacy: copy.onboarding.privacy,
    nameLabel: copy.onboarding.nameLabel,
    addressLabel: copy.onboarding.addressLabel,
    addressHint: copy.onboarding.hints.address,
    options: ADDRESS_OPTIONS,
    validate: (draft) => {
      const value = draft.name.trim()
      if (!value) return onboardingError('name', 'nameEmpty')
      if (value.length > LIMITS.soul.name) return onboardingError('name', 'nameLong')
      if (!draft.addressAs) return onboardingError('address', 'address')
      return null
    },
  },
  {
    id: 'stage',
    kind: 'stage',
    question: copy.onboarding.questions.stage,
    aside: copy.onboarding.asides.stage,
    options: STAGE_OPTIONS,
    validate: (draft) => (draft.stage ? null : onboardingError('stage', 'stage')),
  },
  {
    id: 'scary',
    kind: 'scary',
    question: copy.onboarding.questions.scary,
    aside: copy.onboarding.asides.scary,
    listKey: 'scarySubjects',
    hint: copy.onboarding.hints.subjects,
    generalNote: copy.onboarding.hints.subjectsGeneral,
    customPlaceholder: copy.onboarding.placeholders.customSubject,
    customAria: copy.onboarding.customScarySubjectAria,
    addLabel: copy.onboarding.customAdd,
    validate: () => null,
  },
  {
    id: 'strong',
    kind: 'strong',
    question: copy.onboarding.questions.strong,
    aside: copy.onboarding.asides.strong,
    listKey: 'strongSubjects',
    hint: copy.onboarding.hints.subjects,
    excludedNote: copy.onboarding.hints.strongExcluded,
    customPlaceholder: copy.onboarding.placeholders.customSubject,
    customAria: copy.onboarding.customStrongSubjectAria,
    addLabel: copy.onboarding.customAdd,
    validate: () => null,
  },
  {
    id: 'interests',
    kind: 'interests',
    question: copy.onboarding.questions.interests,
    aside: copy.onboarding.asides.interests,
    hint: copy.onboarding.hints.interests,
    options: INTEREST_OPTIONS,
    customPlaceholder: copy.onboarding.placeholders.customInterest,
    customAria: copy.onboarding.customInterestAria,
    addLabel: copy.onboarding.customAdd,
    validate: (draft) =>
      draft.interests.length > 0 ? null : onboardingError('interests', 'interests'),
  },
  {
    id: 'style',
    kind: 'style',
    question: copy.onboarding.questions.style,
    aside: copy.onboarding.asides.style,
    options: STYLE_OPTIONS,
    validate: (draft) => (draft.learnStyle ? null : onboardingError('style', 'style')),
  },
  {
    id: 'vibe',
    kind: 'vibe',
    question: copy.onboarding.questions.vibe,
    aside: copy.onboarding.asides.vibe,
    hinglishQuestion: copy.onboarding.hinglishQuestion,
    hinglishOptions: HINGLISH_OPTIONS,
    roastQuestion: copy.onboarding.roastQuestion,
    roastLabels: copy.onboarding.roastLabels,
    roastSamples: copy.onboarding.roastSamples,
    roastEmojis: copy.onboarding.roastEmojis,
    roastSliderAria: copy.onboarding.roastSliderAria,
    validate: () => null,
  },
  {
    id: 'goal',
    kind: 'goal',
    question: copy.onboarding.questions.goal,
    aside: copy.onboarding.asides.goal,
    goalLabel: copy.onboarding.goalFields.goalLabel,
    goalHint: copy.onboarding.goalFields.goalHint,
    goalPlaceholder: copy.onboarding.placeholders.examGoal,
    monthLabel: copy.onboarding.goalFields.monthLabel,
    monthHint: copy.onboarding.goalFields.monthHint,
    maxGoalLength: LIMITS.soul.examGoal,
    validate: () => null,
  },
  {
    id: 'buddy',
    kind: 'buddy',
    question: copy.onboarding.questions.buddy,
    aside: copy.onboarding.asides.buddy,
    greetingLabel: copy.onboarding.buddyGreetingLabel,
    validate: (draft) => (draft.personaId ? null : onboardingError('buddy', 'buddy')),
  },
]

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length

/** Fresh draft; `initial` pre-fills every answer (Resume defaults for Settings reuse). */
export function createOnboardingDraft(
  initial?: Soul,
  defaultPersonaId: string = DEFAULT_PERSONA_ID,
): OnboardingDraft {
  const rawMonth = initial?.examDate?.trim() ?? ''
  const month = /^\d{4}-\d{2}/.test(rawMonth) ? rawMonth.slice(0, 7) : ''
  return {
    name: initial?.name.trim().slice(0, LIMITS.soul.name) ?? '',
    addressAs: initial?.addressAs ?? null,
    stage: initial?.stage ?? null,
    scarySubjects: cleanList(initial?.scarySubjects),
    strongSubjects: cleanList(initial?.strongSubjects),
    interests: cleanList(initial?.interests),
    learnStyle: initial?.learnStyle ?? null,
    hinglish: initial?.hinglish ?? 'balanced',
    roastLevel: clampRoastLevel(initial?.roastLevel ?? 3),
    examGoal: initial?.examGoal?.trim().slice(0, LIMITS.soul.examGoal) ?? '',
    examDate: month,
    personaId: defaultPersonaId,
  }
}

/** Validates and clamps the draft into the shared `Soul` contract. */
export function buildSoulFromDraft(draft: OnboardingDraft, updatedAt: number = Date.now()): Soul {
  const soul: Soul = {
    name: draft.name.trim().slice(0, LIMITS.soul.name),
    addressAs: draft.addressAs ?? 'dost',
    stage: draft.stage ?? 'curious',
    strongSubjects: cleanList(draft.strongSubjects),
    scarySubjects: cleanList(draft.scarySubjects),
    interests: cleanList(draft.interests),
    learnStyle: draft.learnStyle ?? 'analogies',
    hinglish: draft.hinglish,
    roastLevel: clampRoastLevel(draft.roastLevel),
    updatedAt,
  }
  const goal = draft.examGoal.trim().slice(0, LIMITS.soul.examGoal)
  if (goal) soul.examGoal = goal
  if (/^\d{4}-\d{2}$/.test(draft.examDate)) soul.examDate = draft.examDate
  return soul
}
