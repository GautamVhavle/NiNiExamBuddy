// Collectible studio library pieces: deterministic generated cover tiles,
// the empty-library wrapper around the kind dioramas and card-shaped loading
// skeletons. Presentation only: no data access, no writes, no network and no
// new storage keys.
import {
  Gamepad2Icon,
  NotebookPenIcon,
  PlusIcon,
  PresentationIcon,
  SquareStackIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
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
import { useMotionPrefs } from '@/lib/motion'
import { activeCastPersona } from '@/features/personas/cast-persona'
import {
  STUDIO_COVER_INK_CLASS,
  STUDIO_COVER_PALETTE_CLASS,
  STUDIO_COVER_PATTERN_STYLE,
  STUDIO_COVER_TILT_CLASS,
} from './artifact-meta'
import type { StudioCoverPalette, StudioCoverSeed } from './artifact-meta'
import { StudioShelfScene } from './StudioShelfScenes'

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
 * Library empty state: a kind-specific NiNi diorama (`StudioShelfScene`), the
 * active character (NiNi by default, or the settings persona), the existing
 * empty copy, a plain hint and one create action.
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
          <StudioShelfScene kind={kind} reduced={reduced} character={character} />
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
