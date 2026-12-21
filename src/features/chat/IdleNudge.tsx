// src/features/chat/IdleNudge.tsx, idle nudge above the composer (Task 7.5,
// polished in Task 3.8, design-system §3): after 25 s idle on a replied
// thread with an empty composer and no stream, NiNi peeks over the composer
// edge beside a sticky note with a suggestion. It never appears on a
// brand-new empty thread. Tap sends, × dismisses, max 2 per thread per
// session. The note lives in the single FloatingNoteArea slot mounted by
// ChatView and holds useFloatingNote('idle-nudge') while visible, so a future
// ChaiBreak note defers it instead of overlapping.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { XIcon } from 'lucide-react'
import type { Soul } from '@shared/types'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { duration, ease, presets, spring, useMotionPrefs } from '@/lib/motion'
import { useFloatingNote } from './floating-note'
import { NUDGE_TIMING, pickNudge } from './nudges'

export type IdleNudgeBubbleProps = {
  text: string
  header: string
  onTap: () => void
  onDismiss: () => void
  className?: string
}

/** Presentational peeking NiNi + sticky-note suggestion (also in kitchen sink). */
export function IdleNudgeBubble({
  text,
  header,
  onTap,
  onDismiss,
  className,
}: IdleNudgeBubbleProps) {
  return (
    <div
      data-slot="idle-nudge"
      className={cn('flex w-full max-w-md min-w-0 items-end gap-1.5', className)}
    >
      <span role="status" className="sr-only">
        {copy.nudges.ui.status.replace('{text}', text)}
      </span>
      <Mascot
        mood="peek"
        interactive
        alt={copy.nudges.ui.mascotAlt}
        className="relative z-0 mb-0.5 shrink-0"
      />
      <Bubble
        align="start"
        variant="sticky"
        tilt="left"
        className="relative z-10 min-w-0 max-w-none flex-1"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 left-4 h-3 w-8 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70"
        />
        <BubbleContent
          render={<button type="button" onClick={onTap} />}
          className="min-h-11 w-full min-w-0 cursor-pointer rounded-[6px] text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="min-w-0 font-hand text-xs leading-snug text-foreground/75 wrap-break-word [overflow-wrap:anywhere]">
              {header}
            </span>
            <span className="min-w-0 text-sm leading-snug font-medium wrap-break-word [overflow-wrap:anywhere]">
              {text}
            </span>
            <span className="min-w-0 font-hand text-xs leading-snug text-foreground/75">
              {copy.nudges.ui.tapHint}
            </span>
          </span>
        </BubbleContent>
      </Bubble>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={copy.nudges.ui.dismiss}
        className="size-11 shrink-0 rounded-full text-foreground/80"
        onClick={onDismiss}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  )
}

type NudgeSession = { shown: number; seen: Set<string> }

// Page-session state keyed by thread id: max 2 nudges per thread, and the seen
// set keeps suggestions / canned lines from repeating.
const sessions = new Map<string, NudgeSession>()

function sessionFor(threadId: string): NudgeSession {
  let session = sessions.get(threadId)
  if (!session) {
    session = { shown: 0, seen: new Set<string>() }
    sessions.set(threadId, session)
  }
  return session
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

const NUDGE_ENTER: Variants = {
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

export type IdleNudgeProps = {
  threadId: string
  enabled: boolean
  busy: boolean
  composerEmpty: boolean
  /** Latest turn is a completed assistant reply. Empty threads are not ready. */
  ready: boolean
  suggestions?: string[]
  personaId: string
  soul: Soul | null
  onSend: (text: string) => void | Promise<void>
  className?: string
}

export function IdleNudge({
  threadId,
  enabled,
  busy,
  composerEmpty,
  ready,
  suggestions,
  personaId,
  soul,
  onSend,
  className,
}: IdleNudgeProps) {
  const { reduced } = useMotionPrefs()
  const visible = useDocumentVisible()
  const { blocked, claim, release, isBlocked } = useFloatingNote('idle-nudge')
  const [nudge, setNudge] = useState<string | null>(null)
  const [cycle, setCycle] = useState(0)
  const suggestionsRef = useRef<string[]>(suggestions ?? [])
  const soulRef = useRef<Soul | null>(soul)

  // Latest suggestions / soul for the timer callback, without making the
  // timer depend on fresh array/object identities.
  useEffect(() => {
    suggestionsRef.current = suggestions ?? []
    soulRef.current = soul
  })

  // Stable keys reset the timer on new suggestions / soul changes.
  const suggestionsKey = (suggestions ?? []).join('\u0000')
  const soulKey = soul ? `${soul.name}\u0000${soul.scarySubjects.join('\u0000')}` : ''

  // Hold the shared floating slot only while a note is actually visible.
  // The timer callback claims the slot before showing; cleanup releases it.
  useEffect(() => {
    if (nudge === null) return
    return () => {
      release()
    }
  }, [nudge, release])

  useEffect(() => {
    if (!enabled || !visible || busy || !composerEmpty || !ready || blocked) return
    const session = sessionFor(threadId)
    if (session.shown >= NUDGE_TIMING.maxPerThread) return
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      if (isBlocked()) return
      const current = sessionFor(threadId)
      if (current.shown >= NUDGE_TIMING.maxPerThread) return
      const next = pickNudge({
        suggestions: suggestionsRef.current,
        personaId,
        soul: soulRef.current,
        seen: current.seen,
      })
      if (!next) return
      if (!claim()) return
      current.seen.add(next)
      current.shown += 1
      setNudge(next)
    }, NUDGE_TIMING.afterReplyMs)
    return () => {
      window.clearTimeout(timer)
      // Any send / typing / stream / visibility change hides a stale nudge.
      setNudge(null)
    }
    // suggestionsKey / soulKey / cycle are deliberate reset triggers.
  }, [
    enabled,
    visible,
    busy,
    composerEmpty,
    ready,
    blocked,
    threadId,
    suggestionsKey,
    soulKey,
    personaId,
    cycle,
    claim,
    isBlocked,
  ])

  const dismiss = (): void => {
    setNudge(null)
    setCycle((value) => value + 1)
  }

  const send = (): void => {
    if (!nudge) return
    const text = nudge
    setNudge(null)
    void Promise.resolve(onSend(text)).catch(() => undefined)
  }

  return (
    <AnimatePresence>
      {nudge ? (
        <motion.div
          key={`idle-nudge:${threadId}:${nudge}`}
          data-slot="idle-nudge-layer"
          data-floating-note="idle-nudge"
          className={cn('pointer-events-none min-w-0', className)}
          variants={reduced ? undefined : NUDGE_ENTER}
          initial={reduced ? { opacity: 0 } : 'hidden'}
          animate={reduced ? { opacity: 1 } : 'visible'}
          exit={EXIT_FADE}
          transition={reduced ? { duration: duration.fast, ease: ease.out } : undefined}
        >
          <div className="pointer-events-auto min-w-0">
            <IdleNudgeBubble
              text={nudge}
              header={pickLine(copy.chat.idleNudges, `nudge:${threadId}:${nudge}`, {
                name: soul?.name,
              })}
              onTap={send}
              onDismiss={dismiss}
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
