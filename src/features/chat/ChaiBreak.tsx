// src/features/chat/ChaiBreak.tsx, healthy study ritual above the composer
// (Task 9.5, docs/design-system.md §3, §7 Chat). Accumulates active, visible,
// non-streaming time in the open thread; after 45 minutes it shows a
// dismissible sticky note once per scoped session key
// `nini:exp:chai-break:<threadId>`. It shares the single FloatingNoteArea
// slot with IdleNudge through useFloatingNote('chai-break'), never steals
// focus, makes no sound and never blocks the composer.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { CoffeeIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { duration, ease, presets, spring, useMotionPrefs } from '@/lib/motion'
import { scopedKey } from '@/lib/user-scope'
import { useFloatingNote } from './floating-note'

const DEFAULT_THRESHOLD_MS = 45 * 60 * 1000
const TICK_MS = 1_000
const SESSION_KEY_PREFIX = 'nini:exp:chai-break'

let qaThresholdMs: number | null = null

/**
 * DEV-only QA hook used by the kitchen-sink preview to shorten the threshold.
 * It is a no-op in production builds: no query param or hidden override ships.
 */
export function setChaiBreakQaThreshold(ms: number | null): void {
  if (!import.meta.env.DEV) return
  qaThresholdMs = ms
}

function thresholdMs(): number {
  return import.meta.env.DEV && qaThresholdMs !== null ? qaThresholdMs : DEFAULT_THRESHOLD_MS
}

// In-memory companion to the scoped sessionStorage flag, so a blocked storage
// still keeps the ritual to once per thread per page session.
const shownThreads = new Set<string>()

function sessionFlagKey(threadId: string): string {
  return scopedKey(`${SESSION_KEY_PREFIX}:${threadId}`)
}

function hasShown(threadId: string): boolean {
  const key = sessionFlagKey(threadId)
  if (shownThreads.has(key)) return true
  try {
    if (window.sessionStorage.getItem(key) === '1') {
      shownThreads.add(key)
      return true
    }
  } catch {
    // Blocked storage: the in-memory set still prevents repeats this session.
  }
  return false
}

function markShown(threadId: string): void {
  const key = sessionFlagKey(threadId)
  shownThreads.add(key)
  try {
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Best-effort only; the ritual never blocks the chat.
  }
}

function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible',
  )

  useEffect(() => {
    const update = (): void => {
      setVisible(document.visibilityState === 'visible')
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  return visible
}

const NOTE_ENTER: Variants = {
  hidden: presets.enterUp.hidden,
  visible: {
    ...presets.enterUp.visible,
    transition: spring.gentle,
  },
}

const EXIT_FADE = {
  opacity: 0,
  transition: { duration: duration.fast, ease: ease.out },
} as const

export type ChaiBreakNoteProps = {
  /** Body line; defaults to the plain-first `copy.rituals.chaiBreak.body` pool. */
  body?: string
  onDismiss: () => void
  className?: string
}

/**
 * Presentational sticky-note break nudge (also in the kitchen sink). The
 * title and body are plain Hinglish; both "Theek hai" and the 44 px close
 * dismiss it. No auto-focus, no sound, no blocking overlay.
 */
export function ChaiBreakNote({ body, onDismiss, className }: ChaiBreakNoteProps): ReactNode {
  const line = body ?? pickLine(copy.rituals.chaiBreak.body, 'chai-break')

  return (
    <div
      data-slot="chai-break"
      className={cn(
        'relative w-full max-w-md min-w-0 -rotate-1 rounded-[6px] border-2 border-foreground/70 bg-sticky px-3.5 pt-3 pb-2.5 text-left text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 left-6 h-3 w-9 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70"
      />
      <span role="status" className="sr-only">
        {copy.rituals.chaiBreak.title} {line}
      </span>
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-[4px] border border-foreground/40 bg-hl-1 text-hl-ink"
        >
          <CoffeeIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="min-w-0 font-hand text-sm leading-tight font-bold wrap-break-word">
            {copy.rituals.chaiBreak.title}
          </p>
          <p className="min-w-0 font-hand text-sm leading-snug font-bold wrap-break-word [overflow-wrap:anywhere]">
            {line}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={copy.common.close}
          className="-mt-1 -mr-1 size-11 shrink-0 rounded-full text-foreground/80"
          onClick={onDismiss}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      <div className="mt-2 flex min-w-0 justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11 border-2 border-foreground/80 bg-paper px-4 font-hand font-bold text-foreground shadow-ink"
          onClick={onDismiss}
        >
          {copy.rituals.chaiBreak.ack}
        </Button>
      </div>
    </div>
  )
}

export type ChaiBreakProps = {
  threadId: string
  /** False when the tab is hidden, a dialog is open or the chat is streaming. */
  paused: boolean
  onDismiss: () => void
  className?: string
}

export function ChaiBreak({ threadId, paused, onDismiss, className }: ChaiBreakProps): ReactNode {
  const { reduced } = useMotionPrefs()
  const visible = useDocumentVisible()
  const { blocked, claim, release } = useFloatingNote('chai-break')
  const [due, setDue] = useState(false)
  const [showing, setShowing] = useState(false)
  const elapsedRef = useRef(0)
  const lastTickRef = useRef<number | null>(null)
  const dismissedRef = useRef(false)

  // Per-thread reset on mount/thread switch. A session flag from an earlier
  // mount keeps the note hidden for the rest of the session.
  useEffect(() => {
    elapsedRef.current = 0
    lastTickRef.current = null
    dismissedRef.current = hasShown(threadId)
    setShowing(false)
    setDue(false)
  }, [threadId])

  // Active, visible timer. The interval clears on unmount, hidden tab and
  // pause; partial time up to the pause is kept, not reset.
  useEffect(() => {
    if (dismissedRef.current || due || paused || !visible) return
    if (hasShown(threadId)) {
      dismissedRef.current = true
      return
    }
    lastTickRef.current = Date.now()
    const tick = (): void => {
      const now = Date.now()
      const last = lastTickRef.current ?? now
      lastTickRef.current = now
      if (document.visibilityState !== 'visible') return
      elapsedRef.current += Math.max(0, now - last)
      if (elapsedRef.current >= thresholdMs()) setDue(true)
    }
    const timer = window.setInterval(tick, TICK_MS)
    return () => {
      if (lastTickRef.current !== null && document.visibilityState === 'visible') {
        elapsedRef.current += Math.max(0, Date.now() - lastTickRef.current)
      }
      lastTickRef.current = null
      window.clearInterval(timer)
    }
  }, [threadId, due, paused, visible])

  // Hold the shared floating slot only while the note is visible. While
  // IdleNudge owns the slot we wait; once it frees up this effect re-runs.
  useEffect(() => {
    if (!due || paused || !visible || dismissedRef.current) {
      setShowing(false)
      return
    }
    if (!claim()) {
      setShowing(false)
      return
    }
    setShowing(true)
    return () => {
      release()
    }
  }, [due, paused, visible, blocked, claim, release])

  useEffect(() => {
    if (!showing) return
    markShown(threadId)
  }, [showing, threadId])

  const dismiss = useCallback(() => {
    markShown(threadId)
    dismissedRef.current = true
    elapsedRef.current = 0
    lastTickRef.current = null
    setDue(false)
    setShowing(false)
    onDismiss()
  }, [onDismiss, threadId])

  const open = showing && !paused && visible
  const body = pickLine(copy.rituals.chaiBreak.body, `chai-break:${threadId}`)

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key={`chai-break:${threadId}`}
          data-slot="chai-break-layer"
          data-floating-note="chai-break"
          className={cn('pointer-events-none min-w-0', className)}
          variants={reduced ? undefined : NOTE_ENTER}
          initial={reduced ? { opacity: 0 } : 'hidden'}
          animate={reduced ? { opacity: 1 } : 'visible'}
          exit={EXIT_FADE}
          transition={reduced ? { duration: duration.fast, ease: ease.out } : undefined}
        >
          <div className="pointer-events-auto min-w-0">
            <ChaiBreakNote body={body} onDismiss={dismiss} />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
