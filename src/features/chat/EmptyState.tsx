// src/features/chat/EmptyState.tsx — chat empty state for `/` drafts and empty
// threads (docs/design-system.md §7 Chat): mascot desk art, rotating headline,
// four starter sticky-note buttons personalised from soul stage / scary subject,
// and a "Kal ka chapter continue kar" card for the last thread.
import { useMemo } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Soul } from '@shared/types'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Card } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { copy, pickLine } from '@/copy'
import type { Thread } from '@/lib/db'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSoul } from '@/lib/repos/soul'
import { useThreads } from '@/lib/repos/threads'

export type ChatEmptyStateProps = {
  /** Receives the starter text; send it as the first message of the thread. */
  onStarter?: (text: string) => void
  startersDisabled?: boolean
  /** Deterministic key for the rotating headline (usually the thread id). */
  stateKey?: string
  /** Current thread id — excluded from the continue card when the thread is empty. */
  currentThreadId?: string
  /** Kitchen-sink override. `undefined` reads the live soul. */
  soul?: Soul | null
  /** Kitchen-sink override. `undefined` reads the live threads. */
  lastThread?: Thread | null
  className?: string
}

const LIST_VARIANTS = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04 } },
} as const

function buildStarters(soul: Soul | null | undefined): string[] {
  const picks: string[] = []
  const scary = soul?.scarySubjects[0]?.trim()
  if (scary) {
    picks.push(copy.empty.starters.scary.replace('{subject}', scary))
  }
  if (soul) {
    const stageLine = copy.empty.starters.stage[soul.stage]
    if (stageLine && !picks.includes(stageLine)) picks.push(stageLine)
  }
  for (const line of copy.empty.starters.defaults) {
    if (picks.length >= 4) break
    if (!picks.includes(line)) picks.push(line)
  }
  return picks.slice(0, 4)
}

/** Most recently updated non-deleted thread, excluding the thread being viewed. */
function latestThread(threads: readonly Thread[], excludeId?: string): Thread | null {
  let best: Thread | null = null
  for (const thread of threads) {
    if (thread.deletedAt !== undefined) continue
    if (excludeId !== undefined && thread.id === excludeId) continue
    if (!best || thread.updatedAt > best.updatedAt) best = thread
  }
  return best
}

function ContinueCard({ thread }: { thread: Thread }) {
  const title = thread.title.trim() || copy.empty.loading.titlePending
  const pending = thread.titleStatus === 'pending'
  const persona =
    BUILT_IN_PERSONAS.find((item) => item.id === thread.personaId) ??
    BUILT_IN_PERSONAS.find((item) => item.id === DEFAULT_PERSONA_ID)

  return (
    <Card size="sm" className="min-w-0 gap-0 py-0">
      <Link
        to={`/c/${thread.id}`}
        aria-label={copy.empty.continue.ariaLabel.replace('{title}', title)}
        className="flex min-h-11 min-w-0 items-center gap-3 p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-hl-1 font-display text-base text-hl-ink"
        >
          {persona?.emoji}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-hand text-xs leading-tight font-bold text-muted-foreground">
            {copy.empty.continue.title}
          </span>
          <span
            className={cn(
              'min-w-0 truncate font-sans text-sm font-semibold text-foreground',
              pending && 'shimmer text-muted-foreground',
            )}
            title={title}
          >
            {title}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-hand text-xs font-bold text-primary">
          {copy.empty.continue.action}
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </span>
      </Link>
    </Card>
  )
}

export function ChatEmptyState({
  onStarter,
  startersDisabled = false,
  stateKey = 'chat-empty',
  currentThreadId,
  soul,
  lastThread,
  className,
}: ChatEmptyStateProps) {
  const { reduced } = useMotionPrefs()
  const liveSoul = useSoul()
  const liveThreads = useThreads()

  const activeSoul = soul !== undefined ? soul : liveSoul
  const continueThread = useMemo(() => {
    if (lastThread !== undefined) return lastThread
    return latestThread(liveThreads, currentThreadId)
  }, [lastThread, liveThreads, currentThreadId])

  const starters = useMemo(() => buildStarters(activeSoul), [activeSoul])
  const headline = pickLine(copy.empty.newChatHeadline, stateKey, { name: activeSoul?.name })

  return (
    <Empty
      data-slot="chat-empty"
      className={cn('min-w-0 border-0 bg-transparent px-2 py-4', className)}
    >
      <EmptyHeader className="max-w-xl min-w-0 gap-2">
        <EmptyMedia className="mb-1">
          <img
            src="/assets/empty/desk.svg"
            alt=""
            aria-hidden="true"
            className="h-28 w-auto max-w-full object-contain sm:h-36"
            loading="lazy"
            decoding="async"
          />
        </EmptyMedia>
        <EmptyTitle className="min-w-0 font-display text-2xl leading-snug wrap-break-word text-foreground sm:text-3xl">
          {headline}
        </EmptyTitle>
        <EmptyDescription className="min-w-0 text-sm text-muted-foreground wrap-break-word">
          {copy.empty.helper}
        </EmptyDescription>
      </EmptyHeader>

      <EmptyContent className="max-w-xl min-w-0 gap-3">
        <motion.div
          className="grid w-full min-w-0 gap-3 sm:grid-cols-2"
          variants={LIST_VARIANTS}
          initial={reduced ? false : 'hidden'}
          animate="visible"
        >
          {starters.map((starter, index) => (
            <motion.div key={starter} variants={presets.listItem} className="min-w-0">
              <Bubble
                align="start"
                variant="sticky"
                tilt={index % 2 === 0 ? 'left' : 'right'}
                className="w-full max-w-none"
              >
                <BubbleContent
                  render={
                    <button
                      type="button"
                      aria-label={starter}
                      onClick={() => onStarter?.(starter)}
                      disabled={!onStarter || startersDisabled}
                    />
                  }
                  className="min-h-11 w-full min-w-0 text-left wrap-break-word [overflow-wrap:anywhere] disabled:opacity-60"
                >
                  {starter}
                </BubbleContent>
              </Bubble>
            </motion.div>
          ))}
        </motion.div>

        {continueThread ? <ContinueCard thread={continueThread} /> : null}
      </EmptyContent>
    </Empty>
  )
}

export { ChatEmptyState as EmptyState }
