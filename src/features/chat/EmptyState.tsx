// src/features/chat/EmptyState.tsx, chat empty state for `/` drafts and empty
// threads (docs/design-system.md §7 Chat): mascot desk art, deterministic
// welcome copy and profile chips built from the learner's soul, and a
// "Pichli chat continue kar" card for the last thread. No suggestion chips here:
// follow-up suggestions only appear under an actual assistant reply.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRightIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Soul } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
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
import { copy } from '@/copy'
import type { Thread } from '@/lib/db'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSoul } from '@/lib/repos/soul'
import { scopedKey } from '@/lib/user-scope'
import { useThreads } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'

const INTRO_CARD_DISMISSED_KEY = 'nini:onboarding-intro-card-dismissed'

function readIntroCardDismissed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(scopedKey(INTRO_CARD_DISMISSED_KEY)) === '1'
  } catch {
    return false
  }
}

function persistIntroCardDismissed(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(scopedKey(INTRO_CARD_DISMISSED_KEY), '1')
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
  /** Current thread id, excluded from the continue card when the thread is empty. */
  currentThreadId?: string
  /** Kitchen-sink override. `undefined` reads the live soul. */
  soul?: Soul | null
  /** Kitchen-sink override. `undefined` reads the live threads. */
  lastThread?: Thread | null
  className?: string
}

type WelcomeCopy = {
  headline: string
  description: string
  chips: string[]
}

/** Deterministic welcome copy built from the learner's soul (never random). */
function buildWelcomeCopy(soul: Soul | null | undefined): WelcomeCopy {
  const w = copy.empty.welcome
  if (!soul) {
    return { headline: w.guestHeadline, description: w.guestDescription, chips: [] }
  }
  const name = soul.name.trim()
  const goal = soul.examGoal?.trim() ?? ''
  const scary = soul.scarySubjects[0]?.trim() ?? ''
  const strong = soul.strongSubjects[0]?.trim() ?? ''
  const interest = soul.interests[0]?.trim() ?? ''
  let headline: string = w.guestHeadline
  if (name) {
    if (goal) headline = w.goalHeadline.replace('{name}', name).replace('{goal}', goal)
    else if (soul.stage === 'curious') headline = w.generalHeadline.replace('{name}', name)
    else if (soul.stage === 'working') headline = w.workingHeadline.replace('{name}', name)
    else headline = w.namedHeadline.replace('{name}', name)
  }
  let personalLine: string = w.fallbackLine
  if (scary) personalLine = w.scaryLine.replace('{subject}', scary)
  else if (strong) personalLine = w.strongLine.replace('{subject}', strong)
  else if (soul.stage === 'curious') personalLine = w.generalLine
  else if (soul.stage === 'working') personalLine = w.workingLine
  else if (interest) personalLine = w.interestLine.replace('{interest}', interest)
  const chips: string[] = [copy.onboarding.stageOptions[soul.stage].label]
  if (goal) chips.push(w.focusChip.replace('{goal}', goal))
  if (scary) chips.push(w.scaryChip.replace('{subject}', scary))
  else if (strong) chips.push(w.strongChip.replace('{subject}', strong))
  if (interest) chips.push(w.interestChip.replace('{interest}', interest))
  return {
    headline,
    description: `${personalLine} ${copy.empty.helper}`,
    chips: chips.slice(0, 4),
  }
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

  const welcome = useMemo(() => buildWelcomeCopy(activeSoul), [activeSoul])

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
            <span className="relative inline-flex items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute top-3 -left-4 z-0 size-7 -rotate-6 rounded-[4px] border-2 border-foreground/70 bg-sticky shadow-ink sm:-left-5 sm:size-8"
              />
              <span
                aria-hidden="true"
                className="absolute -right-4 bottom-2 z-0 size-6 rotate-6 rounded-[4px] border-2 border-foreground/70 bg-hl-2 shadow-ink sm:-right-5 sm:size-7"
              />
              <Mascot
                mood="curious"
                size="xl"
                interactive
                className="relative z-10 size-24 sm:size-28"
              />
            </span>
          </EmptyMedia>
        )}
        <EmptyTitle className="min-w-0 font-display text-2xl leading-snug wrap-break-word text-foreground sm:text-3xl">
          {welcome.headline}
        </EmptyTitle>
        <EmptyDescription className="min-w-0 text-sm text-muted-foreground wrap-break-word">
          {welcome.description}
        </EmptyDescription>
        {welcome.chips.length > 0 ? (
          <div
            data-slot="empty-profile"
            className="flex min-w-0 flex-wrap items-center justify-center gap-1.5"
          >
            {welcome.chips.map((chip, index) => (
              <span
                key={`${index}:${chip}`}
                className="inline-flex min-h-7 max-w-full items-center rounded-full border border-foreground/25 bg-paper/80 px-2.5 py-1 font-hand text-xs leading-snug font-bold text-foreground/80 wrap-break-word"
              >
                {chip}
              </span>
            ))}
          </div>
        ) : null}
      </EmptyHeader>

      {showIntroCard || continueThread ? (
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
          {continueThread ? <ContinueCard thread={continueThread} /> : null}
        </EmptyContent>
      ) : null}
    </Empty>
  )
}

export { ChatEmptyState as EmptyState }
