// ThreadMarker, system events in the thread + the assistant rewind menu
// (docs/ai-elements.md §4.9, Checkpoint pattern: Marker variant="separator"
// with MarkerIcon + MarkerContent, and a Restore action when provided).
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
  /** Announce as a live status only for markers inserted in this session. */
  announce?: boolean
  className?: string
}

type MarkerKind = NiniDataParts['marker']['kind']

const MARKER_ICONS: Record<MarkerKind, ReactNode> = {
  compaction: <BookOpenIcon />,
  'character-switch': <SparklesIcon />,
  'level-switch': <LayersIcon />,
  'quiz-done': <TrophyIcon />,
  rewind: <RotateCcwIcon />,
}

/** Checkpoint separator row for client-only `data-marker` parts. */
export function ThreadMarker({
  marker,
  onRestore,
  restoreLabel,
  announce = true,
  className,
}: ThreadMarkerProps) {
  return (
    <Marker
      variant="separator"
      role={announce ? 'status' : undefined}
      className={cn('not-typeset', className)}
    >
      <MarkerIcon className="text-muted-foreground">{MARKER_ICONS[marker.kind]}</MarkerIcon>
      <MarkerContent className="inline-flex min-w-0 items-center gap-2 font-hand text-xs text-muted-foreground">
        <span className="min-w-0 wrap-break-word">{marker.text}</span>
        {onRestore ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="min-h-11 shrink-0 sm:min-h-6"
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
            aria-label={copy.chat.replyActions}
            className="relative size-11 sm:size-8 sm:after:absolute sm:after:-inset-1.5 sm:after:content-['']"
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
          {copy.chat.rewind}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
