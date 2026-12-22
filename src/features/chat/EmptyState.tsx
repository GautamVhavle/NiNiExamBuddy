// src/features/chat/EmptyState.tsx, chat empty state for `/` drafts and empty
// threads (docs/design-system.md §7 Chat): mascot desk art, deterministic
// welcome copy and profile chips built from the learner's soul, and a
// "Pichli chat continue kar" card for the last thread. No suggestion chips here:
// follow-up suggestions only appear under an actual assistant reply.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { ArrowRightIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Soul } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { DeskNote } from '@/components/experience/DeskNote'
import { ExamCountdown } from '@/components/experience/ExamCountdown'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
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
import { timeOfDay, useLocalDate } from '@/lib/desk'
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

const DESK_STAGGER: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.03 } },
}

/** NiNi's desk: paper sheet, sticky note, highlighter and pencil props behind the live cat. */
function DeskScene({ reduced }: { reduced: boolean }) {
  return (
    <div
      data-slot="desk-scene"
      className="relative flex h-28 w-full max-w-[17rem] items-center justify-center sm:h-32"
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        variants={reduced ? undefined : DESK_STAGGER}
        initial={reduced ? false : 'hidden'}
        animate="visible"
      >
        <motion.div
          variants={presets.enterUp}
          className="absolute inset-x-6 top-1.5 bottom-1.5 -rotate-3 overflow-hidden rounded-[6px] border-2 border-foreground/40 bg-paper shadow-ink"
        >
          <div className="absolute inset-y-0 left-5 w-px bg-margin/70" />
          <div className="absolute inset-x-2 top-4 flex flex-col gap-2.5">
            <div className="h-px w-full bg-rule" />
            <div className="h-px w-4/5 bg-rule" />
            <div className="h-px w-11/12 bg-rule" />
            <div className="h-px w-3/5 bg-rule" />
          </div>
        </motion.div>
        <motion.div
          variants={presets.enterUp}
          className="absolute top-0 left-0 flex size-10 -rotate-6 flex-col justify-end gap-1 rounded-[4px] border-2 border-foreground/70 bg-sticky p-1.5 shadow-ink sm:size-11"
        >
          <span className="block h-0.5 w-full rounded-full bg-foreground/30" />
          <span className="block h-0.5 w-2/3 rounded-full bg-foreground/30" />
        </motion.div>
        <motion.div
          variants={presets.enterUp}
          className="absolute right-1 bottom-2 h-3 w-14 rotate-6 rounded-[2px] bg-hl-2/80"
        />
        <motion.svg
          variants={presets.enterUp}
          focusable="false"
          viewBox="0 0 64 16"
          className="absolute top-1 right-0 h-4 w-16 rotate-12"
        >
          <rect x="2" y="5" width="8" height="6" rx="2" className="fill-hl-2" />
          <rect x="10" y="5" width="42" height="6" className="fill-hl-1" />
          <polygon points="52,5 62,8 52,11" className="fill-foreground/80" />
        </motion.svg>
      </motion.div>
      <Mascot
        mood="curious"
        size="xl"
        interactive
        className="relative z-10 size-24 sm:size-28"
      />
    </div>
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
    <Card data-slot="continue-card" size="sm" className="w-full max-w-full min-w-0 gap-0 py-0">
      <Link
        to={`/c/${thread.id}`}
        aria-label={copy.empty.continue.ariaLabel.replace('{title}', title)}
        className="flex min-h-11 min-w-0 items-center gap-3 p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        {persona ? (
          <PersonaAvatar persona={persona} size="default" className="size-10 shrink-0" />
        ) : null}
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

  // The desk empty state can be taller than a 360 x 640 viewport; the scroller
  // opens at the bottom anchor, so bring the top (NiNi + greeting + headline)
  // into view first.
  useEffect(() => {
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
  const today = useLocalDate()
  const greetingBucket = timeOfDay(today)
  const greetingName = activeSoul?.name.trim() || copy.rituals.greetingFallbackName
  const greeting = pickLine(copy.time.greetings[greetingBucket], greetingBucket, {
    name: greetingName,
    time: String(today.getHours()),
  })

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
          <EmptyMedia className="mb-1 w-full">
            <DeskScene reduced={reduced} />
          </EmptyMedia>
        )}
        <p
          data-slot="desk-greeting"
          className="min-w-0 font-hand text-sm leading-snug font-bold text-primary wrap-break-word"
        >
          {greeting}
        </p>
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

      <EmptyContent className="max-w-xl min-w-0 gap-3">
        <ExamCountdown
          examDate={activeSoul?.examDate}
          examGoal={activeSoul?.examGoal}
          className="max-w-full"
        />
        <DeskNote className="mx-auto w-full max-w-sm" />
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
    </Empty>
  )
}

export { ChatEmptyState as EmptyState }
