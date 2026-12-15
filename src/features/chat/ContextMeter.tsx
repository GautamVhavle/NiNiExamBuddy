// ContextMeter — the "Dimaag meter" in the chat header
// (docs/ai-elements.md §4.8, Context pattern: HoverCard + Progress).
// `used` is the latest assistant reply's `metadata.usage.inputTokens`; `limit`
// is the tier's input budgets (soul + thread memory + study context + history).
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type { TierId } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import { Progress } from '@/components/ui/progress'
import { copy } from '@/copy'
import { cn } from 'cn'

export type ContextMeterProps = {
  tier: TierId
  /** Provider-reported input tokens of the latest assistant reply (0 before any usage). */
  usedTokens: number
  className?: string
}

/** Sum of the tier's input budgets (every budget except the output allowance). */
function contextBudgetTokens(tier: TierId): number {
  const budgets = (TIERS[tier] ?? TIERS[DEFAULT_TIER]).budgets
  return (
    budgets.soulTokens +
    budgets.threadMemoryTokens +
    budgets.contextTokens +
    budgets.historyTokens
  )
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

export function ContextMeter({ tier, usedTokens, className }: ContextMeterProps) {
  const limit = contextBudgetTokens(tier)
  const safeUsed = Number.isFinite(usedTokens) ? Math.max(0, usedTokens) : 0
  const percent = limit > 0 ? Math.round((safeUsed / limit) * 100) : 0
  const band = contextBand(percent)
  const bandLine = copy.chat.context[band]
  const progressValue = Math.max(0, Math.min(100, percent))

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={10}
        closeDelay={100}
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              'min-h-11 shrink-0 gap-1 rounded-full px-2.5 font-hand text-xs text-muted-foreground sm:text-sm',
              className,
            )}
            aria-label={copy.chat.context.aria.replace('{percent}', String(percent))}
          />
        }
      >
        <span aria-hidden="true">🧠</span>
        <span className="tabular-nums">{percent}%</span>
      </HoverCardTrigger>
      <HoverCardContent
        align="end"
        side="bottom"
        className="flex w-64 max-w-[calc(100vw-1rem)] flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium">{copy.chat.context.label}</span>
          <span className="font-mono text-xs text-muted-foreground">
            {copy.chat.context.tokens
              .replace('{used}', formatTokens(safeUsed))
              .replace('{limit}', formatTokens(limit))}
          </span>
        </div>
        <Progress value={progressValue} aria-label={copy.chat.context.progressAria} />
        <p className="min-w-0 text-sm wrap-break-word">{bandLine}</p>
        {band === 'high' ? (
          <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">
            {copy.chat.context.compactionNote}
          </p>
        ) : null}
      </HoverCardContent>
    </HoverCard>
  )
}
