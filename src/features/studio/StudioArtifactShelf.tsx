// Collectible studio library pieces: deterministic generated cover tiles,
// the empty art-shelf state and card-shaped loading skeletons. Presentation
// only: no data access, no writes, no network and no new storage keys.
import {
  Gamepad2Icon,
  NotebookPenIcon,
  PlusIcon,
  PresentationIcon,
  SquareStackIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { copy } from '@/copy'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { StudioKind } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { CastAvatar } from '@/features/personas/CastAvatar'
import { activeCastPersona } from '@/features/personas/cast-persona'
import {
  STUDIO_COVER_INK_CLASS,
  STUDIO_COVER_PALETTE_CLASS,
  STUDIO_COVER_PATTERN_STYLE,
  STUDIO_COVER_TILT_CLASS,
  studioCoverSeed,
} from './artifact-meta'
import type { StudioCoverPalette, StudioCoverSeed } from './artifact-meta'
import { flashcardToneAt } from './flashcard-tones'

const KIND_ICONS: Record<StudioKind, LucideIcon> = {
  game: Gamepad2Icon,
  cheatsheet: NotebookPenIcon,
  visual: PresentationIcon,
  flashcard: SquareStackIcon,
}

/** Decorative lucide glyph for a studio kind (pair with visible text). */
export function StudioKindGlyph({
  kind,
  className,
}: {
  kind: StudioKind
  className?: string
}) {
  const Icon = KIND_ICONS[kind]
  return <Icon aria-hidden="true" className={cn('size-5 shrink-0', className)} />
}

function CoverMotif({ motif, accent }: { motif: number; accent: StudioCoverPalette }) {
  const tone = STUDIO_COVER_INK_CLASS[accent]
  const className = cn('absolute inset-0 size-full', tone)
  switch (motif % 4) {
    case 0:
      return (
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 160 90"
          preserveAspectRatio="xMidYMid slice"
          className={className}
        >
          <circle cx="130" cy="22" r="38" className="fill-current opacity-50" />
          <circle cx="130" cy="22" r="13" className="fill-paper" />
        </svg>
      )
    case 1:
      return (
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 160 90"
          preserveAspectRatio="xMidYMid slice"
          className={className}
        >
          <rect x="94" y="10" width="72" height="15" rx="7.5" className="fill-current opacity-45" />
          <rect x="112" y="33" width="54" height="15" rx="7.5" className="fill-current opacity-30" />
          <rect x="130" y="56" width="36" height="15" rx="7.5" className="fill-current opacity-45" />
        </svg>
      )
    case 2:
      return (
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 160 90"
          preserveAspectRatio="xMidYMid slice"
          className={className}
        >
          <path
            d="M128 8 L136 34 L162 42 L136 50 L128 76 L120 50 L94 42 L120 34 Z"
            className="fill-current opacity-45"
          />
        </svg>
      )
    default:
      return (
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 160 90"
          preserveAspectRatio="xMidYMid slice"
          className={className}
        >
          <path d="M96 90 L124 50 L146 72 L160 58 L160 90 Z" className="fill-current opacity-40" />
          <circle cx="128" cy="24" r="13" className="fill-current opacity-50" />
        </svg>
      )
  }
}

export type StudioArtifactCoverProps = {
  kind: StudioKind
  seed: StudioCoverSeed
  className?: string
}

/**
 * Generated collectible cover tile built from the deterministic seed: a token
 * palette, a CSS pattern layer, one SVG motif, a masking-tape strip and the
 * kind sticker. Decorative; the card around it owns the accessible name.
 */
export function StudioArtifactCover({ kind, seed, className }: StudioArtifactCoverProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="studio-card-cover"
      data-cover-palette={seed.palette}
      data-cover-pattern={seed.pattern}
      data-cover-motif={seed.motif}
      className={cn(
        'relative aspect-video w-full min-w-0 overflow-hidden rounded-lg border-2 border-foreground/80 shadow-ink',
        STUDIO_COVER_PALETTE_CLASS[seed.palette],
        className,
      )}
    >
      <div
        className="absolute inset-0 opacity-15"
        style={STUDIO_COVER_PATTERN_STYLE[seed.pattern]}
      />
      <CoverMotif motif={seed.motif} accent={seed.accent} />
      <span
        data-slot="studio-card-kind-sticker"
        className={cn(
          'absolute bottom-2 left-2 flex size-10 items-center justify-center rounded-lg border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
          STUDIO_COVER_TILT_CLASS[seed.tilt],
        )}
      >
        <StudioKindGlyph kind={kind} />
      </span>
      <span className="absolute top-0 left-1/2 h-3.5 w-12 -translate-x-1/2 rounded-b-[4px] border-x border-b border-foreground/20 bg-paper/85" />
    </div>
  )
}

const SHELF_SLOTS = [0, 1, 2] as const

function shelfSeeds(kind: StudioKind): StudioCoverSeed[] {
  return SHELF_SLOTS.map((slot) =>
    studioCoverSeed({
      id: `shelf-slot-${slot}`,
      kind,
      title: slot === 1 ? 'featured' : 'blank',
    }),
  )
}

const DECK_SHELF_LAYERS = [
  { transform: 'translate(9px, 9px) rotate(4deg)', toneOffset: 2, front: false },
  { transform: 'translate(-8px, 5px) rotate(-3deg)', toneOffset: 1, front: false },
  { transform: 'translate(0px, 0px) rotate(1deg)', toneOffset: 0, front: true },
] as const

function FlashcardShelfScene({
  reduced,
  persona,
}: {
  reduced: boolean
  persona?: PersonaConfig | null
}) {
  const t = copy.studio.flashcards
  const character = activeCastPersona(persona)
  return (
    <div
      data-slot="studio-shelf-scene"
      data-shelf-scene="flashcard"
      className="relative mx-auto flex w-full max-w-[18rem] min-w-0 items-end justify-center pt-1 pb-3 sm:max-w-[20rem]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-3 bottom-0 h-2.5 rounded-md border-2 border-foreground/80 bg-sticky shadow-ink"
      />
      <div className="relative flex items-end">
        <div aria-hidden="true" className="relative mr-2 h-24 w-32 sm:mr-3 sm:h-28 sm:w-36">
          {DECK_SHELF_LAYERS.map((layer, index) => {
            const tone = flashcardToneAt(layer.toneOffset)
            return (
              <motion.div
                key={layer.toneOffset}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: duration.base,
                  ease: ease.out,
                  delay: reduced ? 0 : index * 0.03,
                }}
                className="absolute inset-0"
              >
                <div
                  className={cn(
                    'flex h-full flex-col justify-between rounded-xl border-2 border-foreground/80 px-2.5 py-1.5 shadow-ink',
                    tone.face,
                    tone.ink,
                  )}
                  style={{ transform: layer.transform }}
                >
                  {layer.front ? (
                    <>
                      <span className="inline-flex w-fit items-center rounded-full border border-foreground/70 bg-paper px-1.5 py-0.5 font-hand text-xs leading-none font-bold text-foreground">
                        {t.questionLabel}
                      </span>
                      <span className="flex min-w-0 flex-col gap-1.5">
                        <span className="block h-1.5 w-4/5 rounded-full bg-current opacity-30" />
                        <span className="block h-1.5 w-3/5 rounded-full bg-current opacity-30" />
                      </span>
                    </>
                  ) : (
                    <span className="mt-auto inline-flex w-fit items-center rounded-full border border-foreground/60 bg-paper/85 px-1.5 py-0.5 font-hand text-[0.68rem] leading-none font-bold text-foreground">
                      {t.answerLabel}
                    </span>
                  )}
                </div>
              </motion.div>
            )
          })}
        </div>
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: duration.base,
            ease: ease.out,
            delay: reduced ? 0 : 0.09,
          }}
          className="relative -mb-1 -ml-3 sm:-ml-4"
        >
          {character ? (
            <CastAvatar
              persona={character}
              className="size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80 sm:size-24"
            />
          ) : (
            <Mascot
              mood="curious"
              size="xl"
              interactive
              className="size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80 sm:size-24"
            />
          )}
        </motion.div>
      </div>
    </div>
  )
}

function StudioShelfScene({
  kind,
  reduced,
  persona,
}: {
  kind: StudioKind
  reduced: boolean
  persona?: PersonaConfig | null
}) {
  if (kind === 'flashcard') return <FlashcardShelfScene reduced={reduced} persona={persona} />
  const seeds = shelfSeeds(kind)
  const character = activeCastPersona(persona)
  return (
    <div
      data-slot="studio-shelf-scene"
      data-shelf-scene={kind}
      className="relative mx-auto flex w-full max-w-[18rem] min-w-0 items-end justify-center pt-1 pb-3 sm:max-w-[20rem]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-3 bottom-0 h-2.5 rounded-md border-2 border-foreground/80 bg-sticky shadow-ink"
      />
      <div aria-hidden="true" className="relative flex items-end gap-1.5">
        {seeds.map((seed, index) => (
          <motion.div
            key={index}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: duration.base,
              ease: ease.out,
              delay: reduced ? 0 : index * 0.03,
            }}
            className={cn(
              'relative flex h-[4.5rem] w-12 flex-col justify-end overflow-hidden rounded-md border-2 border-foreground/80 p-1.5 shadow-ink sm:h-[5.5rem] sm:w-16',
              STUDIO_COVER_PALETTE_CLASS[seed.palette],
              index === 0 ? 'rotate-1' : index === 2 ? '-rotate-1' : 'rotate-0',
            )}
          >
            <span
              className="absolute inset-0 opacity-15"
              style={STUDIO_COVER_PATTERN_STYLE[seed.pattern]}
            />
            {index === 1 ? (
              <span className="relative mx-auto flex size-7 items-center justify-center rounded-md border-2 border-foreground/80 bg-paper text-foreground shadow-ink sm:size-8">
                <StudioKindGlyph kind={kind} className="size-4" />
              </span>
            ) : (
              <>
                <span className="relative block h-1 w-2/3 rounded-full bg-current opacity-30" />
                <span className="relative mt-1 block h-1 w-1/2 rounded-full bg-current opacity-30" />
              </>
            )}
          </motion.div>
        ))}
      </div>
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: duration.base,
          ease: ease.out,
          delay: reduced ? 0 : 0.09,
        }}
        className="relative -mb-1 -ml-3 sm:-ml-4"
      >
        {character ? (
          <CastAvatar
            persona={character}
            className="size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80 sm:size-24"
          />
        ) : (
          <Mascot
            mood="curious"
            size="xl"
            interactive
            className="size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80 sm:size-24"
          />
        )}
      </motion.div>
    </div>
  )
}

export type StudioShelfEmptyProps = {
  kind: StudioKind
  title: string
  description: string
  /** Plain, joke-free hint line under the description. */
  hint: string
  cta: string
  onCreate: () => void
  /** Active character from settings; NiNi is used when omitted or default. */
  persona?: PersonaConfig | null
  className?: string
}

/**
 * Library empty state: an empty art shelf with blank covers, the active
 * character (NiNi by default), the existing empty copy, a plain hint and one
 * create action.
 */
export function StudioShelfEmpty({
  kind,
  title,
  description,
  hint,
  cta,
  onCreate,
  persona,
  className,
}: StudioShelfEmptyProps) {
  const { reduced } = useMotionPrefs()
  const character = activeCastPersona(persona)
  return (
    <Empty
      data-slot="empty-state"
      data-studio-empty={kind}
      data-character={character?.id}
      className={cn(
        'min-w-0 border border-dashed border-border/70 bg-card/40 px-4 py-8',
        className,
      )}
    >
      <EmptyHeader className="max-w-md min-w-0 gap-2">
        <EmptyMedia className="mb-1 w-full">
          <StudioShelfScene kind={kind} reduced={reduced} persona={character} />
        </EmptyMedia>
        <EmptyTitle className="min-w-0 font-display text-xl leading-snug wrap-break-word">
          {title}
        </EmptyTitle>
        <EmptyDescription className="min-w-0 wrap-break-word">{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="max-w-md min-w-0 gap-2.5">
        <p
          data-slot="studio-shelf-empty-hint"
          className="min-w-0 font-hand text-sm leading-snug text-muted-foreground wrap-break-word"
        >
          {hint}
        </p>
        <Button type="button" className="min-h-11 px-4 whitespace-normal" onClick={onCreate}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {cta}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

/**
 * Skeleton shaped like a studio project card (cover, chips, title, action) or,
 * for flashcard decks, the fanned preview, tone strip and first-question slip.
 */
export function StudioCardSkeleton({
  kind,
  className,
}: {
  kind?: StudioKind
  className?: string
}) {
  if (kind === 'flashcard') {
    return (
      <div
        aria-hidden="true"
        data-slot="studio-card-skeleton"
        data-studio-card-skeleton="flashcard"
        className={cn(
          'flex h-full min-w-0 flex-col gap-2.5 rounded-xl border-2 border-border bg-card p-2.5',
          className,
        )}
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <Skeleton className="size-11 shrink-0 rounded-lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-5 w-11/12" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <div className="relative h-28 w-full min-w-0">
          <Skeleton className="absolute inset-x-1 top-0.5 h-[5.5rem] rounded-xl" />
        </div>
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Skeleton className="h-12 w-full rounded-md" />
        <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1.5">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="ml-auto h-4 w-16 rounded-full" />
        </div>
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    )
  }
  return (
    <div
      aria-hidden="true"
      data-slot="studio-card-skeleton"
      data-studio-card-skeleton={kind ?? 'default'}
      className={cn(
        'flex h-full min-w-0 flex-col gap-2.5 rounded-xl border-2 border-border bg-card p-2.5',
        className,
      )}
    >
      <Skeleton className="aspect-video w-full rounded-lg" />
      <div className="flex min-w-0 items-center justify-between gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-4 w-16 rounded-full" />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Skeleton className="h-5 w-11/12" />
        <Skeleton className="h-5 w-2/3" />
      </div>
      <Skeleton className="h-4 w-1/2" />
      <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1.5">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <Skeleton className="h-11 w-full rounded-lg" />
    </div>
  )
}
