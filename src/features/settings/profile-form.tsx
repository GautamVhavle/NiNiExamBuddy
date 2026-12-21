// profile-form.tsx, the "Apna intro" soul editor body (Task 10.2):
// paper sections for Basics, Stage, Subjects, Interests, Style & Vibe,
// Goal & exam date and Default buddy, plus the intro rerun card and
// privacy slip. `sections/Profile.tsx` owns persistence and validation;
// the kitchen sink renders this same form with local state.
import { useId } from 'react'
import {
  BookOpenIcon,
  GraduationCapIcon,
  LockIcon,
  PaletteIcon,
  SparklesIcon,
  TargetIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import type { HinglishMix, PersonaConfig, Soul, StudyStage, TeachingStyle } from '@shared/types'
import { StageArt } from '@/components/brand/StageArt'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import {
  ADDRESS_OPTIONS,
  INTEREST_OPTIONS,
  STAGE_OPTIONS,
  STYLE_OPTIONS,
  subjectsForStage,
} from '@/features/soul/onboarding-steps'
import {
  ProfileBuddyGrid,
  ProfileChoiceCards,
  ProfileIntroCard,
  ProfileListEditor,
  ProfilePaperSection,
  ProfileVibeFields,
} from './profile-parts'

const INTEREST_VALUES = INTEREST_OPTIONS.map((option) => option.value)
const PROFILE_INPUT_CLASS = 'h-11 text-base md:text-base'

export type ProfileFormProps = {
  draft: Soul
  nameError: string | null
  reduced: boolean
  personas: readonly PersonaConfig[]
  defaultPersonaId: string
  onNameChange: (value: string) => void
  onNameBlur: () => void
  onCommit: (patch: Partial<Soul>) => void
  onBuddyChange: (personaId: string) => void
  onIntro: (trigger: HTMLElement | null) => void
  className?: string
}

/** The complete soul editor body (paper sections + intro card + privacy slip). */
export function ProfileForm({
  draft,
  nameError,
  reduced,
  personas,
  defaultPersonaId,
  onNameChange,
  onNameBlur,
  onCommit,
  onBuddyChange,
  onIntro,
  className,
}: ProfileFormProps) {
  const section = copy.settings.profile
  const nameId = useId()
  const nameErrorId = useId()
  const nameHintId = useId()
  const goalId = useId()
  const dateId = useId()

  const addressOptions = ADDRESS_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.description,
  }))
  const stageOptions = STAGE_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    leading: <StageArt stage={option.value} size={32} />,
  }))
  const styleOptions = STYLE_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    demo: option.demo,
  }))
  const subjectOptions = subjectsForStage(draft.stage)

  return (
    <div
      data-slot="profile-form"
      className={cn('@container flex min-w-0 flex-col gap-4', className)}
    >
      <ProfilePaperSection id="basics" icon={UserIcon} tone="hl-1" title={section.basicsLegend}>
        <FieldGroup className="gap-4">
          <Field data-invalid={nameError ? true : undefined}>
            <FieldLabel htmlFor={nameId}>{section.nameLabel}</FieldLabel>
            <Input
              id={nameId}
              value={draft.name}
              maxLength={LIMITS.soul.name}
              placeholder={section.namePlaceholder}
              autoComplete="nickname"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? nameErrorId : nameHintId}
              className={PROFILE_INPUT_CLASS}
              onChange={(event) => onNameChange(event.target.value)}
              onBlur={onNameBlur}
            />
            {nameError ? (
              <>
                <FieldError id={nameErrorId} className="font-hand font-bold">
                  {nameError}
                </FieldError>
                <FieldDescription>{section.nameUnsavedNote}</FieldDescription>
              </>
            ) : (
              <FieldDescription id={nameHintId}>{section.nameHint}</FieldDescription>
            )}
          </Field>

          <Field>
            <FieldLabel>{section.addressLabel}</FieldLabel>
            <FieldDescription>{section.addressHint}</FieldDescription>
            <ProfileChoiceCards
              value={draft.addressAs}
              onChange={(value) => onCommit({ addressAs: value })}
              options={addressOptions}
              ariaLabel={section.addressLabel}
              columns={2}
            />
          </Field>
        </FieldGroup>
      </ProfilePaperSection>

      <ProfilePaperSection
        id="stage"
        icon={GraduationCapIcon}
        tone="hl-2"
        title={section.stageLegend}
      >
        <Field>
          <FieldLabel>{section.stageLabel}</FieldLabel>
          <ProfileChoiceCards
            value={draft.stage}
            onChange={(value: StudyStage) => onCommit({ stage: value })}
            options={stageOptions}
            ariaLabel={section.stageLabel}
            columns={3}
          />
        </Field>
      </ProfilePaperSection>

      <ProfilePaperSection
        id="subjects"
        icon={BookOpenIcon}
        tone="hl-3"
        title={section.subjectsLegend}
        description={section.listHint}
      >
        <FieldGroup className="gap-4">
          <ProfileListEditor
            legend={section.scaryLabel}
            values={draft.scarySubjects}
            options={subjectOptions}
            placeholder={section.customSubjectPlaceholder}
            onChange={(next) => onCommit({ scarySubjects: next })}
          />
          <ProfileListEditor
            legend={section.strongLabel}
            values={draft.strongSubjects}
            options={subjectOptions}
            placeholder={section.customSubjectPlaceholder}
            onChange={(next) => onCommit({ strongSubjects: next })}
          />
        </FieldGroup>
      </ProfilePaperSection>

      <ProfilePaperSection
        id="interests"
        icon={SparklesIcon}
        tone="sticky"
        title={section.interestsLegend}
        description={section.listHint}
      >
        <ProfileListEditor
          legend={section.interestsLabel}
          values={draft.interests}
          options={INTEREST_VALUES}
          placeholder={section.customInterestPlaceholder}
          onChange={(next) => onCommit({ interests: next })}
        />
      </ProfilePaperSection>

      <ProfilePaperSection
        id="style"
        icon={PaletteIcon}
        tone="hl-2"
        title={section.styleLegend}
      >
        <FieldGroup className="gap-4">
          <Field className="min-w-0 gap-2">
            <FieldLabel>{section.styleLabel}</FieldLabel>
            <ProfileChoiceCards
              value={draft.learnStyle}
              onChange={(value: TeachingStyle) => onCommit({ learnStyle: value })}
              options={styleOptions}
              ariaLabel={section.styleLabel}
              columns={2}
            />
          </Field>
          <ProfileVibeFields
            hinglish={draft.hinglish}
            roastLevel={draft.roastLevel}
            onHinglishChange={(value: HinglishMix) => onCommit({ hinglish: value })}
            onRoastChange={(value) => onCommit({ roastLevel: value })}
            reduced={reduced}
          />
        </FieldGroup>
      </ProfilePaperSection>

      <ProfilePaperSection
        id="goal"
        icon={TargetIcon}
        tone="hl-1"
        title={section.goalLegend}
      >
        <div className="grid min-w-0 gap-3 @md:grid-cols-2">
          <Field className="min-w-0">
            <FieldLabel htmlFor={goalId}>{section.examGoalLabel}</FieldLabel>
            <Input
              id={goalId}
              value={draft.examGoal ?? ''}
              maxLength={LIMITS.soul.examGoal}
              placeholder={section.examGoalPlaceholder}
              className={PROFILE_INPUT_CLASS}
              onChange={(event) => {
                const value = event.target.value.slice(0, LIMITS.soul.examGoal)
                onCommit({ examGoal: value.length > 0 ? value : undefined })
              }}
            />
            <FieldDescription>{section.examGoalHint}</FieldDescription>
          </Field>
          <Field className="min-w-0">
            <FieldLabel htmlFor={dateId}>{section.examDateLabel}</FieldLabel>
            <Input
              id={dateId}
              type="month"
              value={draft.examDate ?? ''}
              className={PROFILE_INPUT_CLASS}
              onChange={(event) => onCommit({ examDate: event.target.value || undefined })}
            />
            <FieldDescription>{section.examDateHint}</FieldDescription>
          </Field>
        </div>
      </ProfilePaperSection>

      <ProfilePaperSection
        id="buddy"
        icon={UsersIcon}
        tone="hl-3"
        title={section.buddyLegend}
        description={copy.characters.description}
      >
        <ProfileBuddyGrid
          personas={personas}
          value={defaultPersonaId}
          onChange={onBuddyChange}
        />
      </ProfilePaperSection>

      <ProfileIntroCard onOpen={onIntro} />

      <div
        data-slot="profile-privacy"
        className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-4 @md:flex-row @md:items-start @md:justify-between"
      >
        <p className="flex min-w-0 items-start gap-2 text-sm leading-relaxed text-muted-foreground">
          <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span className="min-w-0 wrap-break-word">{section.privacyNote}</span>
        </p>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 shrink-0"
          nativeButton={false}
          render={<Link to="/settings/data" />}
        >
          {section.privacyLink}
        </Button>
      </div>
    </div>
  )
}
