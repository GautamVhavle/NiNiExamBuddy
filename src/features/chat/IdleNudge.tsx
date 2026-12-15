// src/features/chat/IdleNudge.tsx, idle nudge above the composer (Task 7.5,
// design-system §3): after 25 s idle on a replied thread (8 s on an empty
// thread) with an empty composer and no stream, NiNi peeks and offers a
// sticky-note suggestion. Tap sends, × dismisses, ≤ 2 per thread per session.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { XIcon } from 'lucide-react'
import type { Soul } from '@shared/types'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { NUDGE_TIMING, pickNudge } from './nudges'

export type IdleNudgeBubbleProps = {
  text: string
  header: string
  onTap: () => void
  onDismiss: () => void
  className?: string
}

/** Presentational peeking mascot + sticky-note suggestion (also in kitchen sink). */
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
      className={cn('flex w-full max-w-md min-w-0 items-end gap-2', className)}
    >
      <span role="status" className="sr-only">
        {copy.nudges.ui.status.replace('{text}', text)}
      </span>
      <Mascot mood="peek" interactive className="mb-0.5 shrink-0" />
      <Bubble
        align="start"
        variant="sticky"
        tilt="left"
        className="min-w-0 max-w-none flex-1"
      >
        <BubbleContent
          render={<button type="button" onClick={onTap} />}
          className="min-h-11 w-full min-w-0 rounded-[6px] text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="min-w-0 font-hand text-xs leading-snug text-foreground/75">
              {header}
            </span>
            <span className="min-w-0 text-sm leading-snug font-medium wrap-break-word [overflow-wrap:anywhere]">
              {text}
            </span>
          </span>
        </BubbleContent>
      </Bubble>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={copy.nudges.ui.dismiss}
        className="size-11 shrink-0"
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

export type IdleNudgeProps = {
  threadId: string
  enabled: boolean
  busy: boolean
  composerEmpty: boolean
  isEmptyThread: boolean
  /** Latest turn is a completed assistant reply, or the thread is empty. */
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
  isEmptyThread,
  ready,
  suggestions,
  personaId,
  soul,
  onSend,
  className,
}: IdleNudgeProps) {
  const { reduced } = useMotionPrefs()
  const visible = useDocumentVisible()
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

  useEffect(() => {
    if (!enabled || !visible || busy || !composerEmpty || !ready) return
    const session = sessionFor(threadId)
    if (session.shown >= NUDGE_TIMING.maxPerThread) return
    const delay = isEmptyThread
      ? NUDGE_TIMING.emptyThreadMs
      : NUDGE_TIMING.afterReplyMs
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      const current = sessionFor(threadId)
      if (current.shown >= NUDGE_TIMING.maxPerThread) return
      const next = pickNudge({
        suggestions: suggestionsRef.current,
        personaId,
        soul: soulRef.current,
        seen: current.seen,
      })
      if (!next) return
      current.seen.add(next)
      current.shown += 1
      setNudge(next)
    }, delay)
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
    threadId,
    isEmptyThread,
    suggestionsKey,
    soulKey,
    personaId,
    cycle,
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
          className={cn(
            'pointer-events-none absolute inset-x-4 bottom-full z-nudge mx-auto mb-2 max-w-(--chat-width) sm:inset-x-6',
            className,
          )}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reduced
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  y: 8,
                  transition: { duration: duration.fast, ease: ease.out },
                }
          }
          transition={
            reduced ? { duration: duration.fast, ease: ease.out } : spring.gentle
          }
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
