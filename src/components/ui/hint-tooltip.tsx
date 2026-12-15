// src/components/ui/hint-tooltip.tsx — lazy-loaded wrapper for the one
// composer hint tooltip, so Base UI tooltip + positioner aren't in first paint.
import type { ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'

export type HintTooltipProps = {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  triggerClassName?: string
}

export function HintTooltip({
  content,
  children,
  side = 'top',
  triggerClassName = 'inline-flex shrink-0 rounded-full',
}: HintTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className={triggerClassName} />}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} className="max-w-56">
        <p className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{content}</p>
      </TooltipContent>
    </Tooltip>
  )
}

export default HintTooltip
