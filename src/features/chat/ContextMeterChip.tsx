// ContextMeterChip, the header percent chip of the "Dimaag meter"
// (docs/ai-elements.md §4.8). Shared by the lazy ContextMeter (HoverCard
// trigger) and its first-paint fallback in ContextMeterSlot so the swap never
// changes the chip's icon, label or aria. Lucide BrainIcon replaces the old
// emoji icon; the visible "Dimaag" label shows from `sm` up, phones keep the
// 44 px icon + percent pill.
import type { ComponentProps } from 'react'
import { BrainIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { cn } from 'cn'

export type ContextMeterChipProps = Omit<ComponentProps<typeof Button>, 'children'> & {
  /** 0-100+ context usage percent (rounded by the owner). */
  percent: number
}

export function ContextMeterChip({ percent, className, ...props }: ContextMeterChipProps) {
  return (
    <Button
      {...props}
      type="button"
      variant="ghost"
      size="sm"
      aria-label={copy.chat.context.aria.replace('{percent}', String(percent))}
      data-slot="context-meter-chip"
      data-motion-still="true"
      className={cn(
        'min-h-11 shrink-0 gap-1.5 rounded-full border border-border bg-card/70 px-2.5 font-hand text-xs text-muted-foreground outline-none transition-colors hover:border-foreground/30 hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring data-popup-open:border-foreground/40 data-popup-open:bg-muted data-popup-open:text-foreground dark:hover:bg-muted sm:text-sm',
        className,
      )}
    >
      <BrainIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="hidden font-hand text-xs leading-none sm:inline">
        {copy.chat.context.chipLabel}
      </span>
      <span className="leading-none tabular-nums">{percent}%</span>
    </Button>
  )
}
