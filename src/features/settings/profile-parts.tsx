// profile-parts.tsx, presentational building blocks for "Apna intro" (Task 10.2):
// paper sections, paper choice cards, the Hinglish segmented control, wrapping
// chip lists with add/remove, the buddy grid, live roast/vibe samples and the
// Intro dobara de paper card. Persistence lives in `sections/Profile.tsx`; the
// complete form body is `profile-form.tsx`.
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckIcon, PlusIcon, SparklesIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import type { HinglishMix, PersonaConfig, Soul } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { copy } from '@/copy'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { HINGLISH_OPTIONS, clampRoastLevel } from '@/features/soul/onboarding-steps'
import { presets } from '@/lib/motion'

const PROFILE_INPUT_CLASS = 'h-11 text-base md:text-base'

export type ProfileSectionTone = 'hl-1' | 'hl-2' | 'hl-3' | 'sticky'

const TONE_CLASS: Record<ProfileSectionTone, string> = {
  'hl-1': 'bg-hl-1 text-hl-ink',
  'hl-2': 'bg-hl-2 text-hl-ink',
  'hl-3': 'bg-hl-3 text-hl-ink',
  sticky: 'bg-sticky text-foreground',
}

export type ProfilePaperSectionProps = {
  id: string
  icon: LucideIcon
  title: string
  description?: string
  tone?: ProfileSectionTone
  children: ReactNode
  className?: string
}

/** One paper form section: ink border, hard shadow, Kalam heading and icon tile. */
export function ProfilePaperSection({
  id,
  icon: Icon,
  title,
  description,
  tone = 'hl-1',
  children,
  className,
}: ProfilePaperSectionProps) {
  const headingId = useId()
  return (
    <section
      data-slot="profile-section"
      data-section={id}
      aria-labelledby={headingId}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-foreground shadow-ink @xs:p-4',
        className,
      )}
    >
      <header className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 shadow-ink',
            TONE_CLASS[tone],
          )}
        >
          <Icon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3
            id={headingId}
            className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word"
          >
            {title}
          </h3>
          {description ? (
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {description}
            </p>
          ) : null}
        </div>
      </header>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </section>
  )
}

export type ProfileChoiceOption<T extends string> = {
  value: T
  label: ReactNode
  description?: ReactNode
  demo?: ReactNode
  leading?: ReactNode
}

export type ProfileChoiceCardsProps<T extends string> = {
  value: T
  onChange: (value: T) => void
  options: readonly ProfileChoiceOption<T>[]
  ariaLabel: string
  columns?: 2 | 3
  className?: string
}

/** Paper card radios (address, stage, style): 2 px ink border, check when picked. */
export function ProfileChoiceCards<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  columns = 2,
  className,
}: ProfileChoiceCardsProps<T>) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0]
        if (typeof picked === 'string' && picked !== value) onChange(picked as T)
      }}
      aria-label={ariaLabel}
      className={cn(
        'grid w-full min-w-0 items-stretch gap-2',
        columns === 3
          ? 'grid-cols-1 @xs:grid-cols-2 @md:grid-cols-3'
          : 'grid-cols-1 @xs:grid-cols-2',
        className,
      )}
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            data-checked={checked ? 'true' : undefined}
            className={cn(
              'flex h-auto min-h-11 w-full min-w-0 flex-col items-stretch justify-start gap-1.5 rounded-lg border-2 border-foreground/80 bg-background p-3 text-left font-normal whitespace-normal text-foreground shadow-ink outline-none',
              'data-pressed:border-primary data-pressed:bg-accent/50',
              'focus-visible:ring-3 focus-visible:ring-ring',
            )}
          >
            <span className="flex min-w-0 w-full items-start gap-2">
              {option.leading}
              <span className="flex min-w-0 flex-1 items-start gap-1.5">
                <span className="min-w-0 flex-1 text-sm leading-snug font-semibold wrap-break-word">
                  {option.label}
                </span>
                {checked ? (
                  <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                ) : null}
              </span>
            </span>
            {option.description ? (
              <span className="min-w-0 text-xs leading-snug font-normal text-muted-foreground wrap-break-word">
                {option.description}
              </span>
            ) : null}
            {option.demo ? (
              <span className="min-w-0 rounded-md border border-border bg-paper px-2 py-1.5 text-xs leading-snug font-normal text-foreground wrap-break-word">
                {option.demo}
              </span>
            ) : null}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

export type ProfileSegmentedOption<T extends string> = {
  value: T
  label: string
}

/** Three-way Hinglish segmented control inside an ink-bordered paper strip. */
export function ProfileSegmentedChoice<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T
  onChange: (value: T) => void
  options: readonly ProfileSegmentedOption<T>[]
  ariaLabel: string
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0]
        if (typeof picked === 'string' && picked !== value) onChange(picked as T)
      }}
      aria-label={ariaLabel}
      className="grid w-full min-w-0 grid-cols-1 items-stretch gap-1 rounded-xl border-2 border-foreground/80 bg-background p-1 shadow-ink @xs:grid-cols-3"
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={cn(
              'h-auto min-h-11 w-full min-w-0 flex-row items-center justify-center gap-1 rounded-md border-2 border-transparent bg-transparent px-2 py-2 whitespace-normal text-foreground outline-none',
              'data-pressed:border-primary data-pressed:bg-hl-1 data-pressed:text-hl-ink',
              'focus-visible:ring-3 focus-visible:ring-ring',
              checked && 'shadow-ink',
            )}
          >
            <span className="flex min-w-0 items-center justify-center gap-1">
              {checked ? <CheckIcon aria-hidden="true" className="size-4 shrink-0" /> : null}
              <span className="min-w-0 text-center text-xs leading-tight font-semibold wrap-break-word sm:text-sm">
                {option.label}
              </span>
            </span>
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

type ListError = { kind: 'max' | 'tooLong'; message: string }

export type ProfileListEditorProps = {
  legend: string
  values: string[]
  options: readonly string[]
  placeholder: string
  onChange: (next: string[]) => void
}

/** Multi-select chips + custom "Jod de" row; keeps the existing limits and errors. */
export function ProfileListEditor({
  legend,
  values,
  options,
  placeholder,
  onChange,
}: ProfileListEditorProps) {
  const section = copy.settings.profile
  const inputId = useId()
  const errorId = useId()
  const [custom, setCustom] = useState('')
  const [error, setError] = useState<ListError | null>(null)
  const max = LIMITS.soul.listItems

  const merged: string[] = [...options]
  for (const value of values) {
    if (!merged.some((item) => item.toLowerCase() === value.toLowerCase())) merged.push(value)
  }

  const handleToggle = (next: string[]) => {
    if (next.length > max) {
      setError({ kind: 'max', message: section.listMax.replace('{max}', String(max)) })
      return
    }
    setError(null)
    onChange(next)
  }

  const handleAdd = () => {
    const value = custom.trim().replace(/\s+/g, ' ')
    if (!value) return
    if (value.length > LIMITS.soul.examGoal) {
      setError({
        kind: 'tooLong',
        message: section.customTooLong.replace('{max}', String(LIMITS.soul.examGoal)),
      })
      return
    }
    const existing =
      merged.find((item) => item.toLowerCase() === value.toLowerCase()) ?? value
    if (values.includes(existing)) {
      setCustom('')
      setError(null)
      return
    }
    if (values.length >= max) {
      setError({ kind: 'max', message: section.listMax.replace('{max}', String(max)) })
      return
    }
    onChange([...values, existing])
    setCustom('')
    setError(null)
  }

  return (
    <Field data-slot="profile-list-editor" className="min-w-0 gap-2">
      <FieldLabel>{legend}</FieldLabel>
      <ToggleGroup
        multiple
        value={values}
        onValueChange={handleToggle}
        aria-label={section.listAria.replace('{label}', legend)}
        aria-describedby={error ? errorId : undefined}
        className="flex w-full min-w-0 flex-wrap gap-2"
      >
        {merged.map((option) => {
          const selected = values.includes(option)
          return (
            <ToggleGroupItem
              key={option}
              value={option}
              className={cn(
                'h-auto min-h-11 max-w-full shrink-0 touch-manipulation items-center justify-center rounded-md border-2 border-foreground/80 bg-background px-3 py-2 text-sm font-medium whitespace-normal text-foreground shadow-ink outline-none',
                'data-pressed:border-primary data-pressed:bg-hl-1 data-pressed:text-hl-ink',
                'focus-visible:ring-3 focus-visible:ring-ring',
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                {selected ? <CheckIcon aria-hidden="true" className="size-4 shrink-0" /> : null}
                <span className="min-w-0 wrap-break-word">{option}</span>
              </span>
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      <div className="flex min-w-0 flex-wrap items-stretch gap-2">
        <Field className="min-w-0 flex-1 basis-40 gap-1">
          <FieldLabel htmlFor={inputId} className="sr-only">
            {legend}
          </FieldLabel>
          <Input
            id={inputId}
            value={custom}
            maxLength={LIMITS.soul.examGoal}
            placeholder={placeholder}
            aria-invalid={error?.kind === 'tooLong' ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={PROFILE_INPUT_CLASS}
            onChange={(event) => {
              setCustom(event.target.value)
              setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleAdd()
              }
            }}
          />
        </Field>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0 gap-1 px-3"
          onClick={handleAdd}
        >
          <PlusIcon aria-hidden="true" data-icon="inline-start" />
          {section.add}
        </Button>
      </div>
      {error ? (
        <FieldError id={errorId} className="font-hand font-bold">
          {error.message}
        </FieldError>
      ) : null}
    </Field>
  )
}

export type ProfileBuddyGridProps = {
  personas: readonly PersonaConfig[]
  value: string
  onChange: (personaId: string) => void
  className?: string
}

/** Default buddy grid with live pixel avatars; picking writes `defaultPersonaId`. */
export function ProfileBuddyGrid({
  personas,
  value,
  onChange,
  className,
}: ProfileBuddyGridProps) {
  return (
    <ToggleGroup
      value={value ? [value] : []}
      onValueChange={(next) => {
        const picked = next[0]
        if (typeof picked === 'string' && picked !== value) onChange(picked)
      }}
      aria-label={copy.settings.profile.buddyLegend}
      className={cn(
        'grid w-full min-w-0 grid-cols-1 items-stretch gap-2 @xs:grid-cols-2 @md:grid-cols-3',
        className,
      )}
    >
      {personas.map((persona) => {
        const checked = persona.id === value
        return (
          <ToggleGroupItem
            key={persona.id}
            value={persona.id}
            data-slot="profile-buddy-card"
            data-persona-id={persona.id}
            data-default={checked ? 'true' : undefined}
            className={cn(
              'flex h-auto min-h-11 w-full min-w-0 flex-col items-stretch justify-start gap-2 rounded-lg border-2 border-foreground/80 bg-background p-3 text-left font-normal whitespace-normal text-foreground shadow-ink outline-none',
              'data-pressed:border-primary data-pressed:bg-accent/50',
              'focus-visible:ring-3 focus-visible:ring-ring',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <PersonaAvatar persona={persona} size="lg" className="size-11 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="min-w-0 font-display text-base leading-tight text-foreground wrap-break-word">
                    {persona.name}
                  </span>
                  {checked ? (
                    <span className="inline-flex shrink-0 items-center rounded-sm border border-foreground/70 bg-paper px-1.5 py-0.5 font-hand text-xs leading-none font-bold text-foreground">
                      {copy.characters.defaultTag}
                    </span>
                  ) : null}
                </span>
              </span>
            </span>
            <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
              {persona.tagline}
            </span>
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

export type ProfileVibeFieldsProps = {
  hinglish: HinglishMix
  roastLevel: Soul['roastLevel']
  onHinglishChange: (value: HinglishMix) => void
  onRoastChange: (value: Soul['roastLevel']) => void
  reduced: boolean
}

/** Hinglish segmented control + roast slider, both with a live paper sample. */
export function ProfileVibeFields({
  hinglish,
  roastLevel,
  onHinglishChange,
  onRoastChange,
  reduced,
}: ProfileVibeFieldsProps) {
  const section = copy.settings.profile
  const onboarding = copy.onboarding
  const hinglishSample =
    HINGLISH_OPTIONS.find((option) => option.value === hinglish)?.sample ?? ''
  const roastLabel = onboarding.roastLabels[roastLevel] ?? ''
  const roastEmoji = onboarding.roastEmojis[roastLevel] ?? ''
  const roastSample = onboarding.roastSamples[roastLevel] ?? ''

  return (
    <>
      <Field className="min-w-0 gap-2">
        <FieldLabel>{section.hinglishLabel}</FieldLabel>
        <ProfileSegmentedChoice
          value={hinglish}
          onChange={onHinglishChange}
          options={HINGLISH_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
          ariaLabel={section.hinglishLabel}
        />
        <div
          data-slot="profile-hinglish-sample"
          className="min-w-0 rounded-md border border-border bg-paper px-3 py-2 text-sm leading-relaxed text-foreground"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.p
              key={hinglishSample}
              variants={presets.fadeSwap}
              initial={reduced ? false : 'initial'}
              animate="animate"
              exit="exit"
              className="min-w-0 wrap-break-word"
            >
              {hinglishSample}
            </motion.p>
          </AnimatePresence>
        </div>
      </Field>

      <Field className="min-w-0 gap-2">
        <FieldLabel>{section.roastLabel}</FieldLabel>
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
            0
          </span>
          <Slider
            className="min-w-0 flex-1 pt-8 pb-2 [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:after:-inset-3 [&_[data-slot=slider-track]]:h-2"
            min={0}
            max={5}
            step={1}
            value={[roastLevel]}
            thumbLabel={() => roastEmoji}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value
              if (typeof next === 'number') {
                const clamped = clampRoastLevel(next)
                if (clamped !== roastLevel) onRoastChange(clamped)
              }
            }}
            aria-label={section.roastSliderAria}
          />
          <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
            5
          </span>
        </div>
        <p className="min-w-0 font-hand text-sm font-bold text-foreground wrap-break-word">
          {roastEmoji} {roastLabel}
        </p>
        <div
          data-slot="profile-roast-sample"
          className="min-h-10 min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.p
              key={roastSample}
              variants={presets.fadeSwap}
              initial={reduced ? false : 'initial'}
              animate="animate"
              exit="exit"
              className="min-w-0 wrap-break-word"
            >
              {roastSample}
            </motion.p>
          </AnimatePresence>
        </div>
      </Field>
    </>
  )
}

export type ProfileIntroCardProps = {
  onOpen: (trigger: HTMLElement | null) => void
  className?: string
}

/** Highlighted paper card entry for the existing Intro dobara de rerun dialog. */
export function ProfileIntroCard({ onOpen, className }: ProfileIntroCardProps) {
  const section = copy.settings.profile
  const headingId = useId()
  return (
    <section
      data-slot="profile-intro-card"
      aria-labelledby={headingId}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-foreground shadow-ink @xs:p-4 @md:flex-row @md:items-center @md:justify-between @md:gap-4',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
        >
          <SparklesIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 id={headingId} className="min-w-0 font-hand text-base leading-snug font-bold">
            <span className="box-decoration-clone rounded-[0.22em] bg-hl-1 px-1 py-0.5 text-hl-ink">
              {section.introTitle}
            </span>
          </h3>
          <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
            {section.introHelper}
          </p>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {section.introNote}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full shrink-0 @md:w-auto"
        onClick={(event) => onOpen(event.currentTarget)}
      >
        <SparklesIcon data-icon="inline-start" aria-hidden="true" />
        {section.introButton}
      </Button>
    </section>
  )
}
