// src/features/chat/ContextMeterSlot.tsx, first-paint chip for the Dimaag
// meter; the chip + context-map dialog mount after first paint so the chat
// header paints immediately.
import { Suspense, lazy } from 'react'
import { useAfterPaint } from '@/hooks/use-after-paint'
import { contextPercent } from './context-budget'
import { ContextMeterChip } from './ContextMeterChip'
import type { ContextMeterProps } from './ContextMeter'

const ContextMeter = lazy(() =>
  import('./ContextMeter').then((module) => ({ default: module.ContextMeter })),
)

export function ContextMeterSlot(props: ContextMeterProps) {
  const { tier, usedTokens, className } = props
  const afterPaint = useAfterPaint()
  const percent = contextPercent(tier, usedTokens)

  if (!afterPaint) return <ContextMeterChip percent={percent} className={className} />

  return (
    <Suspense fallback={<ContextMeterChip percent={percent} className={className} />}>
      <ContextMeter {...props} />
    </Suspense>
  )
}
