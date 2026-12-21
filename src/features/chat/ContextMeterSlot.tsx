// src/features/chat/ContextMeterSlot.tsx, first-paint chip for the Dimaag
// meter; the HoverCard + Progress implementation loads after first paint.
import { Suspense, lazy } from 'react'
import { useAfterPaint } from '@/hooks/use-after-paint'
import { contextPercent } from './context-budget'
import { ContextMeterChip } from './ContextMeterChip'
import type { ContextMeterProps } from './ContextMeter'

const ContextMeter = lazy(() =>
  import('./ContextMeter').then((module) => ({ default: module.ContextMeter })),
)

export function ContextMeterSlot({ tier, usedTokens, className }: ContextMeterProps) {
  const afterPaint = useAfterPaint()
  const percent = contextPercent(tier, usedTokens)

  if (!afterPaint) return <ContextMeterChip percent={percent} className={className} />

  return (
    <Suspense fallback={<ContextMeterChip percent={percent} className={className} />}>
      <ContextMeter tier={tier} usedTokens={usedTokens} className={className} />
    </Suspense>
  )
}
