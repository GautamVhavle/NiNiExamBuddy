import type * as React from 'react'
import { cn } from 'cn'
import { RefreshCwIcon } from 'lucide-react'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { LIMITS } from '@shared/limits'
import { copy } from '@/copy'

const TOO_BIG_MB = Math.round(LIMITS.docMaxBytes / 1_000_000)

const CODE_MESSAGES: Record<string, string> = {
  RATE_LIMITED: copy.errors.rateLimit,
  UPSTREAM_ERROR: copy.errors.upstream,
  UPSTREAM_TIMEOUT: copy.errors.timeout,
  PAYLOAD_TOO_LARGE: copy.errors.tooBig.replace('{mb}', String(TOO_BIG_MB)),
}

const getErrorCode = (error: unknown): string | undefined => {
  if (!error || typeof error !== 'object') return undefined
  if ('code' in error && typeof error.code === 'string') return error.code
  if ('error' in error) {
    const inner = error.error
    if (inner && typeof inner === 'object' && 'code' in inner && typeof inner.code === 'string') {
      return inner.code
    }
  }
  return undefined
}

export type ErrorStateProps = {
  error: unknown
  onRetry?: () => void
  /** Extra actions (e.g. a "Ghar chal" link on route error boundaries). */
  actions?: React.ReactNode
  className?: string
}

/** What happened + what to do next + retry (docs/design-system.md §4). */
export function ErrorState({ error, onRetry, actions, className }: ErrorStateProps) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  const code = getErrorCode(error)
  const description = offline
    ? copy.errors.offline
    : ((code ? CODE_MESSAGES[code] : undefined) ?? copy.errors.generic)

  return (
    <Empty
      role="alert"
      data-slot="error-state"
      className={cn('min-w-0 border border-dashed border-border bg-card/40 px-4 py-8', className)}
    >
      <EmptyHeader className="max-w-md min-w-0">
        <EmptyMedia className="mb-2">
          <Mascot mood="shocked" size="xl" className="size-16" interactive />
        </EmptyMedia>
        <EmptyTitle className="min-w-0 font-display text-xl leading-snug wrap-break-word">
          {copy.errors.title}
        </EmptyTitle>
        <EmptyDescription className="min-w-0 wrap-break-word">{description}</EmptyDescription>
      </EmptyHeader>
      {onRetry || actions ? (
        <EmptyContent className="flex-row flex-wrap justify-center gap-2">
          {onRetry ? (
            <Button onClick={onRetry} className="min-h-11 px-4">
              <RefreshCwIcon data-icon="inline-start" />
              {copy.errors.retry}
            </Button>
          ) : null}
          {actions}
        </EmptyContent>
      ) : null}
    </Empty>
  )
}
