// src/features/chat/ContextMeterSlot.tsx — first-paint chip for the Dimaag
// meter; the HoverCard + Progress implementation loads after first paint.
import { Suspense, lazy } from 'react'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { cn } from 'cn'
import { useAfterPaint } from '@/hooks/use-after-paint'
import { contextPercent } from './context-budget'
import type { ContextMeterProps } from './ContextMeter'

const ContextMeter = lazy(() =>
  import('./ContextMeter').then((module) => ({ default: module.ContextMeter })),
)

function ContextChip({
  percent,
  className,
}: {
  percent: number
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        'min-h-11 shrink-0 gap-1 rounded-full px-2.5 font-hand text-xs text-muted-foreground sm:text-sm',
        className,
      )}
      aria-label={copy.chat.context.aria.replace('{percent}', String(percent))}
    >
      <span aria-hidden="true">🧠</span>
      <span className="tabular-nums">{percent}%</span>
    </Button>
  )
}

export function ContextMeterSlot({ tier, usedTokens, className }: ContextMeterProps) {
  const afterPaint = useAfterPaint()
  const percent = contextPercent(tier, usedTokens)

  if (!afterPaint) return <ContextChip percent={percent} className={className} />

  return (
    <Suspense fallback={<ContextChip percent={percent} className={className} />}>
      <ContextMeter tier={tier} usedTokens={usedTokens} className={className} />
    </Suspense>
  )
}
