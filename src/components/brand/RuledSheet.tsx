import type * as React from 'react'
import { cn } from 'cn'
import { MessageContent } from '@/components/ui/message'

/**
 * Rough-copy skin for `MessageContent`: ruled lines + a red margin line.
 * Uses only theme tokens (`--rule`, `--margin`, `paper`).
 */
export const ruledSheetClassName = cn(
  'relative rounded-lg border border-rule/70 bg-paper py-4 pr-4 pl-12 text-foreground shadow-none sm:pl-14',
  '[background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(1.65em_-_1px),var(--rule)_calc(1.65em_-_1px),var(--rule)_1.65em)]',
  'before:pointer-events-none before:absolute before:inset-y-0 before:left-8 before:w-0.5 before:bg-margin sm:before:left-10',
  '[&_[data-slot=message-footer]]:px-0 [&_[data-slot=message-header]]:px-0',
)

export type RuledSheetProps = React.ComponentProps<typeof MessageContent>

export function RuledSheet({ className, ...props }: RuledSheetProps) {
  return <MessageContent className={cn(ruledSheetClassName, className)} {...props} />
}
