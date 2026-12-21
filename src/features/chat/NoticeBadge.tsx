// src/features/chat/NoticeBadge.tsx, calm paper notice for `data-notice` parts
// (tier fallback, context trimmed). Copy comes from the part, falling back to
// the copy deck by kind. Same quiet note language as ErrorTurn.
import { InfoIcon } from 'lucide-react'
import { cn } from 'cn'
import type { NiniDataParts } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { copy } from '@/copy'

export type NoticeKind = NiniDataParts['notice']['kind']

export type NoticeBadgeProps = {
  kind: NoticeKind
  text?: string
  className?: string
}

export function NoticeBadge({ kind, text, className }: NoticeBadgeProps) {
  const message = text?.trim() || copy.notices[kind]

  return (
    <Badge
      variant="hand"
      role="note"
      data-notice-kind={kind}
      className={cn(
        'h-auto max-w-full min-w-0 items-start gap-2 rounded-md border border-border bg-card/70 px-2.5 py-1.5 text-left font-hand text-xs leading-snug font-bold whitespace-normal text-foreground',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="mt-px inline-flex size-4 shrink-0 items-center justify-center rounded-sm bg-hl-1 text-hl-ink"
      >
        <InfoIcon className="size-3" />
      </span>
      <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{message}</span>
    </Badge>
  )
}
