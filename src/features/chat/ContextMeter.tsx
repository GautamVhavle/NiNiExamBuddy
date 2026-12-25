// src/features/chat/ContextMeter.tsx, "Dimaag meter" trigger in the chat header.
// Clicking the chip opens the responsive ContextMapDialog (treemap + layer
// breakdown + auto-compaction/cache status). The last reply's provider input
// tokens feed the chip percentage; the server-built snapshot feeds the map.
import { useState } from 'react'
import type { ContextSnapshot, TierId } from '@shared/types'
import { ContextMeterChip } from './ContextMeterChip'
import { ContextMapDialog } from './ContextMapDialog'
import { contextBudgetTokens } from './context-budget'

export type ContextMeterProps = {
  tier: TierId
  /** Provider-reported input tokens of the latest assistant reply (0 before any usage). */
  usedTokens: number
  /** Server-built layer snapshot stored on the latest assistant reply metadata. */
  snapshot?: ContextSnapshot
  /** Prompt tokens served from the provider cache, when reported. */
  cacheReadTokens?: number
  /** Prompt tokens written to the provider cache, when reported. */
  cacheWriteTokens?: number
  className?: string
}

export function ContextMeter({
  tier,
  usedTokens,
  snapshot,
  cacheReadTokens,
  cacheWriteTokens,
  className,
}: ContextMeterProps) {
  const limit = contextBudgetTokens(tier)
  const safeUsed = Number.isFinite(usedTokens) ? Math.max(0, usedTokens) : 0
  const percent = limit > 0 ? Math.round((safeUsed / limit) * 100) : 0
  const [open, setOpen] = useState(false)

  return (
    <>
      <ContextMeterChip
        percent={percent}
        className={className}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      />
      <ContextMapDialog
        open={open}
        onOpenChange={setOpen}
        tier={tier}
        usedTokens={safeUsed}
        snapshot={snapshot}
        cacheReadTokens={cacheReadTokens}
        cacheWriteTokens={cacheWriteTokens}
      />
    </>
  )
}
