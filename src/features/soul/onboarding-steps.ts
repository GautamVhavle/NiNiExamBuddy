// src/features/soul/onboarding-steps.ts, typed "Pehle intro" step config.
// Copy lives in src/copy (docs/copy-deck.md Onboarding); subject / interest
// option names are data constants seeded from the task spec.
import { LIMITS } from '@shared/limits'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { HinglishMix, Soul, StudyStage, TeachingStyle } from '@shared/types'
import { copy } from '@/copy'

export type OnboardingStepId =
  | 'name'
  | 'address'
  | 'stage'
  | 'subjects'
  | 'interests'
  | 'style'
  | 'language'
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

export type AddressOption = {
  value: AddressAs
  label: string
  description: string
}

export type StageOption = {
  value: StudyStage
  label: string
  emoji: string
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
  niniLine: string
  title: string
  description?: string
  required: boolean
  validate: (draft: OnboardingDraft) => string | null
}

export type NameStep = BaseStep & {
  id: 'name'
  kind: 'name'
  helper: string
  placeholder: string
  privacy: string
  maxLength: number
}

export type AddressStep = BaseStep & {
  id: 'address'
  kind: 'address'
  helper: string
  options: readonly AddressOption[]
}

export type StageStep = BaseStep & {
  id: 'stage'
  kind: 'stage'
  options: readonly StageOption[]
}

export type SubjectsStep = BaseStep & {
  id: 'subjects'
  kind: 'subjects'
  strongTitle: string
  helper: string
  customPlaceholder: string
  customAria: string
  addLabel: string
}

export type InterestsStep = BaseStep & {
  id: 'interests'
  kind: 'interests'
  helper: string
  options: readonly InterestOption[]
  customPlaceholder: string
  customAria: string
  addLabel: string
}

export type StyleStep = BaseStep & {
  id: 'style'
  kind: 'style'
  helper: string
  options: readonly StyleOption[]
}

export type LanguageStep = BaseStep & {
  id: 'language'
  kind: 'language'
  helper: string
  hinglishTitle: string
  hinglishOptions: readonly HinglishOption[]
  roastTitle: string
  roastLabels: readonly string[]
  roastSamples: readonly string[]
  roastSliderAria: string
}

export type GoalStep = BaseStep & {
  id: 'goal'
  kind: 'goal'
  helper: string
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
  helper: string
  greetingLabel: string
}

export type OnboardingStep =
  | NameStep
  | AddressStep
  | StageStep
  | SubjectsStep
  | InterestsStep
  | StyleStep
  | LanguageStep
  | GoalStep
  | BuddyStep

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

const ADDRESS_ORDER: readonly AddressAs[] = ['bhai', 'behen', 'dost', 'naam']
const STYLE_ORDER: readonly TeachingStyle[] = [
  'analogies',
  'step-by-step',
  'story',
  'exam-hacks',
]
const HINGLISH_ORDER: readonly HinglishMix[] = ['hindi-heavy', 'balanced', 'english-heavy']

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
  emoji: copy.onboarding.stageOptions[value].emoji,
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
    niniLine: copy.onboarding.niniLines.name,
    title: copy.onboarding.name,
    helper: copy.onboarding.helper.name,
    placeholder: copy.onboarding.placeholders.name,
    privacy: copy.onboarding.privacy,
    maxLength: LIMITS.soul.name,
    required: true,
    validate: (draft) => {
      const value = draft.name.trim()
      if (!value) return copy.onboarding.errors.nameEmpty
      if (value.length > LIMITS.soul.name) return copy.onboarding.errors.nameLong
      return null
    },
  },
  {
    id: 'address',
    kind: 'address',
    niniLine: copy.onboarding.niniLines.address,
    title: copy.onboarding.address,
    description: copy.onboarding.helper.address,
    helper: copy.onboarding.helper.address,
    options: ADDRESS_OPTIONS,
    required: true,
    validate: (draft) => (draft.addressAs ? null : copy.onboarding.errors.address),
  },
  {
    id: 'stage',
    kind: 'stage',
    niniLine: copy.onboarding.niniLines.stage,
    title: copy.onboarding.stage,
    options: STAGE_OPTIONS,
    required: true,
    validate: (draft) => (draft.stage ? null : copy.onboarding.errors.stage),
  },
  {
    id: 'subjects',
    kind: 'subjects',
    niniLine: copy.onboarding.niniLines.subjects,
    title: copy.onboarding.scary,
    strongTitle: copy.onboarding.strong,
    helper: copy.onboarding.helper.subjects,
    customPlaceholder: copy.onboarding.placeholders.customSubject,
    customAria: copy.onboarding.customSubjectAria,
    addLabel: copy.onboarding.customAdd,
    required: true,
    validate: (draft) =>
      draft.stage === 'curious' ||
      (draft.scarySubjects.length > 0 && draft.strongSubjects.length > 0)
        ? null
        : copy.onboarding.errors.subjects,
  },
  {
    id: 'interests',
    kind: 'interests',
    niniLine: copy.onboarding.niniLines.interests,
    title: copy.onboarding.interests,
    helper: copy.onboarding.helper.interests,
    options: INTEREST_OPTIONS,
    customPlaceholder: copy.onboarding.placeholders.customInterest,
    customAria: copy.onboarding.customInterestAria,
    addLabel: copy.onboarding.customAdd,
    required: true,
    validate: (draft) =>
      draft.interests.length > 0 ? null : copy.onboarding.errors.interests,
  },
  {
    id: 'style',
    kind: 'style',
    niniLine: copy.onboarding.niniLines.style,
    title: copy.onboarding.styleQuestion,
    helper: copy.onboarding.helper.style,
    options: STYLE_OPTIONS,
    required: true,
    validate: (draft) => (draft.learnStyle ? null : copy.onboarding.errors.style),
  },
  {
    id: 'language',
    kind: 'language',
    niniLine: copy.onboarding.niniLines.language,
    title: copy.onboarding.hinglishQuestion,
    description: copy.onboarding.helper.language,
    helper: copy.onboarding.helper.language,
    hinglishTitle: copy.onboarding.hinglishQuestion,
    hinglishOptions: HINGLISH_OPTIONS,
    roastTitle: copy.onboarding.roastQuestion,
    roastLabels: copy.onboarding.roastLabels,
    roastSamples: copy.onboarding.roastSamples,
    roastSliderAria: copy.onboarding.roastSliderAria,
    required: true,
    validate: () => null,
  },
  {
    id: 'goal',
    kind: 'goal',
    niniLine: copy.onboarding.niniLines.goal,
    title: copy.onboarding.goalQuestion,
    description: copy.onboarding.helper.goal,
    helper: copy.onboarding.helper.goal,
    goalLabel: copy.onboarding.goalFields.goalLabel,
    goalHint: copy.onboarding.goalFields.goalHint,
    goalPlaceholder: copy.onboarding.placeholders.examGoal,
    monthLabel: copy.onboarding.goalFields.monthLabel,
    monthHint: copy.onboarding.goalFields.monthHint,
    maxGoalLength: LIMITS.soul.examGoal,
    required: false,
    validate: (draft) => {
      if (draft.examGoal.trim().length > LIMITS.soul.examGoal) {
        return copy.onboarding.errors.customTooLong.replace(
          '{max}',
          String(LIMITS.soul.examGoal),
        )
      }
      return null
    },
  },
  {
    id: 'buddy',
    kind: 'buddy',
    niniLine: copy.onboarding.niniLines.buddy,
    title: copy.onboarding.buddyQuestion,
    description: copy.onboarding.helper.buddy,
    helper: copy.onboarding.helper.buddy,
    greetingLabel: copy.onboarding.buddyGreetingLabel,
    required: true,
    validate: (draft) => (draft.personaId ? null : copy.onboarding.errors.buddy),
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
