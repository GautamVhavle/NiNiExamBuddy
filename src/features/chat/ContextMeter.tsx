// ContextMeter, the "Dimaag meter" in the chat header
// (docs/ai-elements.md §4.8, Context pattern: HoverCard + Progress).
// `used` is the latest assistant reply's `metadata.usage.inputTokens`; `limit`
// is the tier's input budgets (soul + thread memory + study context + history).
// The chip shares ContextMeterChip with the first-paint fallback; the popover
// explains the meter in plain Hinglish, formats used/limit tokens, tints the
// Progress bar by context band (hl-3 low, hl-1 mid, hl-2 high) with 50% and
// 80% ticks, and calls out compaction on the high band. Bands, budgets and
// calculations are unchanged.
import { useState } from 'react'
import type { TierId } from '@shared/types'
import { BookOpenIcon, BrainIcon } from 'lucide-react'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import { Progress } from '@/components/ui/progress'
import { copy } from '@/copy'
import { cn } from 'cn'
import { contextBudgetTokens } from './context-budget'
import { ContextMeterChip } from './ContextMeterChip'

export type ContextMeterProps = {
  tier: TierId
  /** Provider-reported input tokens of the latest assistant reply (0 before any usage). */
  usedTokens: number
  className?: string
}

type ContextBand = 'low' | 'mid' | 'high'

/** < 50% low · 50–80% mid · > 80% high (docs/copy-deck.md Dimaag meter). */
function contextBand(percent: number): ContextBand {
  if (percent < 50) return 'low'
  if (percent <= 80) return 'mid'
  return 'high'
}

function formatTokens(value: number): string {
  if (value < 1000) return String(value)
  return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`
}

/** Band tints for the meter bar and percent pill (AA with hl-ink text). */
const BAND_BAR: Record<ContextBand, string> = {
  low: '[&_[data-slot=progress-indicator]]:bg-hl-3',
  mid: '[&_[data-slot=progress-indicator]]:bg-hl-1',
  high: '[&_[data-slot=progress-indicator]]:bg-hl-2',
}

const BAND_CHIP: Record<ContextBand, string> = {
  low: 'border-foreground/30 bg-hl-3 text-hl-ink',
  mid: 'border-foreground/30 bg-hl-1 text-hl-ink',
  high: 'border-foreground/30 bg-hl-2 text-hl-ink',
}

export function ContextMeter({ tier, usedTokens, className }: ContextMeterProps) {
  const limit = contextBudgetTokens(tier)
  const safeUsed = Number.isFinite(usedTokens) ? Math.max(0, usedTokens) : 0
  const percent = limit > 0 ? Math.round((safeUsed / limit) * 100) : 0
  const band = contextBand(percent)
  const bandLine = copy.chat.context[band]
  const progressValue = Math.max(0, Math.min(100, percent))
  const tokenLine = copy.chat.context.tokens
    .replace('{used}', formatTokens(safeUsed))
    .replace('{limit}', formatTokens(limit))
  // Hover opens on desktop; a tap toggles on touch (no hover-only info).
  // Base UI PreviewCard dismisses on Escape while open (touch or keyboard).
  const [open, setOpen] = useState(false)

  return (
    <HoverCard open={open} onOpenChange={setOpen}>
      <HoverCardTrigger
        delay={10}
        closeDelay={100}
        render={
          <ContextMeterChip
            percent={percent}
            className={className}
            onPointerDown={(event) => {
              if (event.pointerType === 'touch') setOpen((value) => !value)
            }}
          />
        }
      />
      <HoverCardContent
        align="end"
        side="bottom"
        data-band={band}
        className="flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-3 border border-rule/70 p-3"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-md border border-foreground/30 bg-hl-1 text-hl-ink"
          >
            <BrainIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="min-w-0 font-hand text-sm font-bold text-foreground">
                {copy.chat.context.label}
              </span>
              <span
                className={cn(
                  'shrink-0 rounded-full border px-2 py-0.5 font-mono text-[0.68rem] leading-none font-bold tabular-nums',
                  BAND_CHIP[band],
                )}
              >
                {percent}%
              </span>
            </div>
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {copy.chat.context.explainer}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span className="font-hand text-xs font-bold text-muted-foreground">
              {copy.chat.context.usedLabel}
            </span>
            <span className="font-mono text-xs text-foreground tabular-nums">
              {tokenLine}
            </span>
          </div>
          <div data-slot="context-meter-progress" className="relative min-w-0">
            <Progress
              value={progressValue}
              aria-label={copy.chat.context.progressAria}
              data-band={band}
              className={cn(
                'min-w-0 gap-0 [&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-track]]:rounded-full',
                BAND_BAR[band],
              )}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-popover"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-4/5 w-px -translate-x-1/2 bg-popover"
            />
          </div>
          <div aria-hidden="true" className="relative h-3">
            <span className="absolute left-1/2 -translate-x-1/2 font-mono text-[0.65rem] leading-none text-muted-foreground">
              {copy.chat.context.thresholdMid}
            </span>
            <span className="absolute left-4/5 -translate-x-1/2 font-mono text-[0.65rem] leading-none text-muted-foreground">
              {copy.chat.context.thresholdHigh}
            </span>
          </div>
        </div>

        <div
          data-slot="context-meter-band"
          className="flex min-w-0 items-start gap-2 rounded-md border border-rule/70 bg-card px-2.5 py-2"
        >
          <span
            aria-hidden="true"
            className={cn('mt-1.5 size-2 shrink-0 rounded-full border', BAND_CHIP[band])}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-hand text-xs font-bold text-foreground">
              {copy.chat.context.band[band]}
            </span>
            <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word">
              {bandLine}
            </p>
          </div>
        </div>

        {band === 'high' ? (
          <div
            data-slot="context-meter-compaction"
            className="flex min-w-0 items-start gap-2 rounded-md border border-rule/70 bg-card px-2.5 py-2"
          >
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-[4px] border border-foreground/30 bg-hl-1 text-hl-ink"
            >
              <BookOpenIcon className="size-3.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-hand text-xs font-bold text-foreground">
                {copy.chat.context.compactionTitle}
              </span>
              <p className="min-w-0 text-xs leading-relaxed text-foreground wrap-break-word">
                {copy.chat.context.compactionNote}
              </p>
            </div>
          </div>
        ) : null}
      </HoverCardContent>
    </HoverCard>
  )
}
