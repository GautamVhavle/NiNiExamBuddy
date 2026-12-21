// src/features/chat/FeedbackBridge.tsx, the transient re-explain bridge label
// shown above the follow-up explanation after "Thoda simple karo" / "Bouncer
// gaya" feedback (Task 4.4, design-system §3). Presentational only: it is not
// a persisted thread marker; ChatView shows it while a re-explain request is
// active and clears it once the new reply completes.
import { PencilIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'

export type FeedbackBridgeKind = 'simpler' | 'bouncer'

export type FeedbackBridgeProps = {
  kind: FeedbackBridgeKind
  className?: string
}

/** Quiet paper slip between the auto follow-up ask and NiNi's next reply. */
export function FeedbackBridge({ kind, className }: FeedbackBridgeProps) {
  return (
    <div
      data-slot="feedback-bridge"
      data-kind={kind}
      role="note"
      className={cn(
        'flex min-w-0 items-center justify-center gap-2 px-1 py-0.5',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-0 min-w-4 flex-1 border-t border-dashed border-rule"
      />
      <p className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-rule/70 bg-paper px-2.5 py-1 font-hand text-xs leading-snug text-muted-foreground">
        <PencilIcon aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="min-w-0 wrap-break-word">{copy.chat.bridge[kind]}</span>
      </p>
      <span
        aria-hidden="true"
        className="h-0 min-w-4 flex-1 border-t border-dashed border-rule"
      />
    </div>
  )
}
