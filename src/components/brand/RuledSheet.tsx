import type * as React from 'react'
import { cn } from 'cn'
import { MessageContent } from '@/components/ui/message'
import { useSettings } from '@/stores/settings'

/**
 * Rough-copy skin for `MessageContent`: paper sheet with a red margin line.
 * Ruled lines are painted per prose block (see `index.css`) so AI markdown
 * lines always sit on a rule, independent of headers, code blocks or tables.
 * Plain paper keeps the sheet clean with no lines, margin line or extra inset.
 */
export const ruledSheetClassName = cn(
  'ruled-sheet relative rounded-lg border border-rule/70 bg-paper py-4 pr-4 pl-12 text-foreground shadow-none sm:pl-14',
  '[&_[data-slot=message-footer]]:px-0 [&_[data-slot=message-header]]:px-0',
)

export const plainSheetClassName = cn(
  'relative rounded-lg border border-border bg-paper px-4 py-4 text-foreground shadow-none sm:px-5',
  '[&_[data-slot=message-footer]]:px-0 [&_[data-slot=message-header]]:px-0',
)

export type RuledSheetProps = React.ComponentProps<typeof MessageContent>

export function RuledSheet({ className, ...props }: RuledSheetProps) {
  const paperStyle = useSettings((state) => state.paperStyle)
  return (
    <MessageContent
      className={cn(paperStyle === 'plain' ? plainSheetClassName : ruledSheetClassName, className)}
      {...props}
    />
  )
}
