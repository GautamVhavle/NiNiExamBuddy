// src/features/chat/EmptyState.tsx, chat empty state for `/` drafts and empty
// threads (docs/design-system.md §7 Chat): mascot desk art, rotating headline,
// four starter sticky-note buttons personalised from soul stage / scary subject,
// and a "Kal ka chapter continue kar" card for the last thread.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRightIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Soul } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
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
import { useSettings } from '@/stores/settings'

const INTRO_CARD_DISMISSED_KEY = 'nini:onboarding-intro-card-dismissed'

function readIntroCardDismissed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(INTRO_CARD_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

function persistIntroCardDismissed(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(INTRO_CARD_DISMISSED_KEY, '1')
  } catch {
    // Dismissal is best-effort when storage is blocked.
  }
}

export type OnboardingIntroCardProps = {
  /** Kitchen-sink override; defaults to a link to `/welcome`. */
  onStart?: () => void
  onDismiss?: () => void
  className?: string
}

/** Dismissible "Intro de de, better samjhaunga" card for a skipped intro. */
export function OnboardingIntroCard({ onStart, onDismiss, className }: OnboardingIntroCardProps) {
  const body = (
    <span className="flex min-w-0 flex-1 items-start gap-2.5">
      <Mascot size="default" className="mt-0.5" decorative />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="min-w-0 font-display text-base leading-snug wrap-break-word text-foreground">
          {copy.onboarding.introCard.title}
        </span>
        <span className="min-w-0 text-sm leading-snug wrap-break-word text-foreground/80">
          {copy.onboarding.introCard.description}
        </span>
        <span className="inline-flex items-center gap-1 pt-0.5 font-hand text-sm font-bold text-primary">
          {copy.onboarding.introCard.cta}
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </span>
      </span>
    </span>
  )

  return (
    <Card
      data-slot="onboarding-intro-card"
      className={cn(
        'w-full min-w-0 gap-0 overflow-hidden rounded-[6px] border-2 border-foreground/80 bg-sticky py-0 text-foreground ring-0 shadow-ink',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-1 p-2 pr-1">
        {onStart ? (
          <button
            type="button"
            onClick={onStart}
            className="flex min-h-11 min-w-0 flex-1 items-start rounded-md p-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {body}
          </button>
        ) : (
          <Link
            to="/welcome"
            className="flex min-h-11 min-w-0 flex-1 items-start rounded-md p-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {body}
          </Link>
        )}
        {onDismiss ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-11 shrink-0 text-foreground hover:bg-foreground/10"
            aria-label={copy.onboarding.introCard.dismiss}
            onClick={onDismiss}
          >
            <XIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </Card>
  )
}

export type ChatEmptyStateProps = {
  /** Receives the starter text; send it as the first message of the thread. */
  onStarter?: (text: string) => void
  startersDisabled?: boolean
  /** Deterministic key for the rotating headline (usually the thread id). */
  stateKey?: string
  /** Current thread id, excluded from the continue card when the thread is empty. */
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
  const title = stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending
  const pending = thread.titleStatus === 'pending'
  const persona =
    BUILT_IN_PERSONAS.find((item) => item.id === thread.personaId) ??
    BUILT_IN_PERSONAS.find((item) => item.id === DEFAULT_PERSONA_ID)

  return (
    <Card size="sm" className="min-w-0 gap-0 py-0">
      <Link
        to={`/c/${thread.id}`}
        aria-label={copy.empty.continue.ariaLabel.replace('{title}', title)}
        className="flex min-h-11 min-w-0 items-center gap-3 p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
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
  const onboarding = useSettings((state) => state.onboarding)
  const [introDismissed, setIntroDismissed] = useState(readIntroCardDismissed)
  const showIntroCard = onboarding === 'skipped' && !introDismissed
  const rootRef = useRef<HTMLDivElement>(null)

  // The skipped-intro empty state is taller than a 360 px viewport; the
  // scroller opens at the bottom anchor, so bring the top (mascot + headline)
  // into view first.
  useEffect(() => {
    if (!showIntroCard) return
    const frame = window.requestAnimationFrame(() => {
      const viewport = rootRef.current?.closest<HTMLElement>(
        '[data-slot="message-scroller-viewport"]',
      )
      if (viewport) viewport.scrollTop = 0
    })
    return () => window.cancelAnimationFrame(frame)
  }, [showIntroCard])

  const activeSoul = soul !== undefined ? soul : liveSoul
  const continueThread = useMemo(() => {
    if (lastThread !== undefined) return lastThread
    return latestThread(liveThreads, currentThreadId)
  }, [lastThread, liveThreads, currentThreadId])

  const starters = useMemo(() => buildStarters(activeSoul), [activeSoul])
  const headline = pickLine(copy.empty.newChatHeadline, stateKey, { name: activeSoul?.name })

  return (
    <Empty
      ref={rootRef}
      data-slot="chat-empty"
      className={cn(
        'min-w-0 justify-center-safe border-0 bg-transparent px-2 py-4',
        showIntroCard && 'gap-3',
        className,
      )}
    >
      <EmptyHeader className="max-w-xl min-w-0 gap-2">
        {showIntroCard ? null : (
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
        )}
        <EmptyTitle className="min-w-0 font-display text-2xl leading-snug wrap-break-word text-foreground sm:text-3xl">
          {headline}
        </EmptyTitle>
        <EmptyDescription className="min-w-0 text-sm text-muted-foreground wrap-break-word">
          {copy.empty.helper}
        </EmptyDescription>
      </EmptyHeader>

      <EmptyContent className="max-w-xl min-w-0 gap-3">
        <AnimatePresence initial={false}>
          {showIntroCard ? (
            <motion.div
              key="onboarding-intro-card"
              variants={presets.pop}
              initial={reduced ? false : 'hidden'}
              animate="visible"
              exit={reduced ? undefined : 'exit'}
              className="w-full min-w-0"
            >
              <OnboardingIntroCard
                onDismiss={() => {
                  persistIntroCardDismissed()
                  setIntroDismissed(true)
                }}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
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
