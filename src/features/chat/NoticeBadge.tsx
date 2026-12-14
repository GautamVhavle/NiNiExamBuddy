// src/features/chat/NoticeBadge.tsx — compact notice for `data-notice` parts
// (tier fallback, context trimmed). Copy comes from the part, falling back to
// the copy deck by kind.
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
        'h-auto max-w-full min-w-0 items-start gap-1.5 rounded-md px-2.5 py-1 text-left font-hand text-xs leading-snug font-bold whitespace-normal text-hl-ink',
        className,
      )}
    >
      <InfoIcon aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{message}</span>
    </Badge>
  )
}
