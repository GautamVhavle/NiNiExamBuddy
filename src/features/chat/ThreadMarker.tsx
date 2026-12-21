// ThreadMarker, system events in the thread + the assistant rewind menu
// (docs/ai-elements.md §4.9, Checkpoint pattern: Marker variant="separator"
// with MarkerIcon + MarkerContent, and a Restore action when provided).
// Restyled as a notebook margin annotation (Task 4.3): a short dashed rule on
// each side, a small highlighter-tinted icon tile and Kalam text. Markers are
// presentational; MessageList owns the single polite live region so historical
// markers never re-announce on load.
import type { ReactNode } from 'react'
import {
  BookOpenIcon,
  LayersIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  SparklesIcon,
  TrophyIcon,
} from 'lucide-react'
import type { NiniDataParts } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Marker, MarkerContent, MarkerIcon } from '@/components/ui/marker'
import { copy } from '@/copy'
import { cn } from 'cn'

export type ThreadMarkerProps = {
  marker: NiniDataParts['marker']
  /** Optional Checkpoint restore action; hidden when not provided. */
  onRestore?: () => void
  restoreLabel?: string
  className?: string
}

type MarkerKind = NiniDataParts['marker']['kind']

const MARKER_ICONS: Record<MarkerKind, ReactNode> = {
  compaction: <BookOpenIcon aria-hidden="true" className="size-3.5" />,
  'character-switch': <SparklesIcon aria-hidden="true" className="size-3.5" />,
  'level-switch': <LayersIcon aria-hidden="true" className="size-3.5" />,
  'quiz-done': <TrophyIcon aria-hidden="true" className="size-3.5" />,
  rewind: <RotateCcwIcon aria-hidden="true" className="size-3.5" />,
}

/** Token-only ink tiles per marker kind (AA with their text token). */
const MARKER_TONES: Record<MarkerKind, string> = {
  compaction: 'bg-hl-1 text-hl-ink',
  'character-switch': 'bg-hl-2 text-hl-ink',
  'level-switch': 'bg-secondary text-secondary-foreground',
  'quiz-done': 'bg-hl-3 text-hl-ink',
  rewind: 'bg-sticky text-foreground',
}

/** Checkpoint separator row for client-only `data-marker` parts. */
export function ThreadMarker({
  marker,
  onRestore,
  restoreLabel,
  className,
}: ThreadMarkerProps) {
  return (
    <Marker
      variant="separator"
      data-thread-marker="true"
      data-marker-kind={marker.kind}
      className={cn(
        'not-typeset gap-2 before:mr-2 before:h-0 before:min-w-3 before:flex-1 before:border-t before:border-dashed before:border-rule before:bg-transparent after:ml-2 after:h-0 after:min-w-3 after:flex-1 after:border-t after:border-dashed after:border-rule after:bg-transparent',
        className,
      )}
    >
      <MarkerIcon
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-[5px] border border-foreground/25 shadow-none',
          MARKER_TONES[marker.kind],
        )}
      >
        {MARKER_ICONS[marker.kind]}
      </MarkerIcon>
      <MarkerContent className="inline-flex min-w-0 max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-md border border-rule/70 bg-paper px-2.5 py-1.5 font-hand text-xs leading-snug text-foreground group-data-[variant=separator]/marker:flex-initial group-data-[variant=separator]/marker:text-left">
        <span className="min-w-0 wrap-break-word">{marker.text}</span>
        {onRestore ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="min-h-11 shrink-0 px-2.5 font-hand text-xs sm:min-h-8"
            onClick={onRestore}
          >
            {restoreLabel ?? copy.toasts.undo}
          </Button>
        ) : null}
      </MarkerContent>
    </Marker>
  )
}

export type AssistantTurnMenuProps = {
  onRewind: () => void
  disabled?: boolean
}

/**
 * The assistant turn's `⋯` menu: *Yahan tak wapas chal* (Checkpoint restore).
 * ChatView truncates the conversation after that turn and offers Undo.
 */
export function AssistantTurnMenu({ onRewind, disabled = false }: AssistantTurnMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={copy.chat.actions.more}
            className="relative size-11 shrink-0 rounded-lg text-muted-foreground pointer-fine:size-8 pointer-fine:after:absolute pointer-fine:after:-inset-1.5 pointer-fine:after:content-['']"
            disabled={disabled}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuItem
          className="min-h-11"
          disabled={disabled}
          onClick={onRewind}
        >
          <RotateCcwIcon aria-hidden="true" />
          {copy.chat.actions.rewind}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
