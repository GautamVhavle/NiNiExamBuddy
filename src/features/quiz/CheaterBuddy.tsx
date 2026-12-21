// src/features/quiz/CheaterBuddy.tsx, the exam hall's tiny cheat chatbox.
// Replies stay indirect first (nudge, then one wrong option's trap), and reveal
// the correct option once the learner pushes enough. The buddy rests as a
// launcher pill so the exam paper never shrinks; opening the panel starts the
// teacher patrol, a loud warning gives a few seconds to hide, and only a
// learner who is actually using the buddy can get caught.
// Restyle (Task 5.5): pixel ghost avatar tile, Bach gaya ribbon, paper chat
// panel with avatar bubbles, chit-zabt confiscation slip. Patrol timings and
// reveal logic are unchanged.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, Ref } from 'react'
import { motion } from 'motion/react'
import {
  ChevronUpIcon,
  EyeOffIcon,
  LockIcon,
  SendIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { QuizQuestion } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { duration, ease, haptic, spring, useMotionPrefs } from '@/lib/motion'
import { optionLetter } from './ChitsDialog'
import { InvigilatorOverlay } from './InvigilatorOverlay'
import type { InvigilatorMode } from './InvigilatorOverlay'

const BUDDY_INPUT_MAX = 160
const PATROL_MIN_MS = 14_000
const PATROL_MAX_MS = 28_000
const WARNING_MS = 4_000
const WATCH_MS = 4_800
const COOLDOWN_MS = 10_000
const STREAM_TICK_MS = 28
const STREAM_MIN_MS = 600
const STREAM_MAX_MS = 1_500
const FORCE_PATTERN =
  /(seedha|sidha|sidhe|direct|answer|jawab|bata\s*de|batao|bata\s*do|jaldi|please|pls|force|pakka|confirm|sahi\s*jawab|bol\s*de|reveal)/i

function randomBetween(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

type TeacherPhase = 'calm' | 'warning' | 'watching' | 'caught' | 'confiscated'
type BuddyMessage = {
  id: string
  role: 'user' | 'buddy'
  text: string
  streaming?: boolean
}

let messageCounter = 0
function nextMessageId(): string {
  messageCounter += 1
  return `buddy-msg-${Date.now()}-${messageCounter}`
}

/** Small pixel ghost avatar (original 14x14 grid, crisp edges). Decorative. */
export function BuddyAvatar({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 14 14"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
      data-slot="cheater-buddy-avatar"
      className={cn('block size-4 shrink-0', className)}
    >
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5 0H9V1H11V2H12V3H13V10H10V9H9V10H5V9H4V10H1V3H2V2H3V1H5ZM4 4H6V6H4ZM8 4H10V6H8Z"
      />
    </svg>
  )
}

export type BuddyLauncherPillProps = {
  safeCount?: number
  onClick?: () => void
  buttonRef?: Ref<HTMLButtonElement>
  ariaControls?: string
  ariaExpanded?: boolean
  className?: string
}

/**
 * Exam-hall buddy dock launcher: pixel ghost tile, title and tagline, and a
 * `Bach gaya ×N` ribbon when the learner has hidden safely. 44 px tall.
 */
export function BuddyLauncherPill({
  safeCount = 0,
  onClick,
  buttonRef,
  ariaControls,
  ariaExpanded = false,
  className,
}: BuddyLauncherPillProps) {
  const savesLabel =
    safeCount > 0 ? copy.quiz.buddySaves.replace('{count}', String(safeCount)) : null
  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="outline"
      aria-label={copy.quiz.buddyOpen}
      aria-controls={ariaControls}
      aria-expanded={ariaExpanded}
      data-slot="cheater-buddy-launcher"
      onClick={onClick}
      className={cn(
        'pointer-events-auto min-h-11 max-w-full gap-2.5 rounded-full border-2 border-foreground/80 bg-paper py-1.5 pr-3 pl-2 text-left text-foreground shadow-ink hover:bg-paper',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
      >
        <BuddyAvatar className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="font-display text-sm leading-tight">{copy.quiz.buddyTitle}</span>
          {savesLabel ? (
            <span
              data-slot="cheater-buddy-saves-ribbon"
              className="inline-flex shrink-0 items-center rounded-sm border border-foreground/70 bg-hl-3 px-1.5 py-px font-hand text-[0.62rem] leading-tight font-bold text-hl-ink"
            >
              {savesLabel}
            </span>
          ) : null}
        </span>
        <span className="min-w-0 font-hand text-[0.68rem] leading-tight text-muted-foreground">
          {copy.quiz.buddyTagline}
        </span>
      </span>
      <ChevronUpIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Button>
  )
}

export type BuddyWarningCardProps = {
  warningMs: number
  onHide?: () => void
  hideButtonRef?: Ref<HTMLButtonElement>
  className?: string
}

/**
 * Warning paper note: danger stripe and tile on paper, draining bar, focused
 * `Chhupa le` button plus the Esc hint. Same strings, timing and callbacks.
 */
export function BuddyWarningCard({
  warningMs,
  onHide,
  hideButtonRef,
  className,
}: BuddyWarningCardProps) {
  return (
    <div
      data-slot="cheater-buddy-panel"
      data-phase="warning"
      className={cn(
        'pointer-events-auto flex w-full min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink sm:w-[22rem]',
        className,
      )}
    >
      <span aria-hidden="true" className="block h-1.5 w-full shrink-0 bg-destructive" />
      <div className="flex min-w-0 items-start gap-2.5 px-3 py-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-destructive text-destructive-foreground shadow-ink"
        >
          <EyeOffIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="min-w-0 font-display text-sm leading-tight wrap-break-word">
            {copy.quiz.buddyWarningTitle}
          </p>
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.quiz.buddyWarningBody}
          </p>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 border-t-2 border-dashed border-rule/80 px-3 pt-2.5 pb-3">
        <Button
          ref={hideButtonRef}
          type="button"
          onClick={onHide}
          className="buddy-hide-button min-h-11 w-full px-3"
        >
          <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
          {copy.quiz.buddyHideButton}
          <span className="ml-auto font-hand text-[0.68rem] font-normal">
            {copy.quiz.buddyHideHint}
          </span>
        </Button>
        <div
          aria-hidden="true"
          className="buddy-warning-drain h-1.5 overflow-hidden rounded-full border border-foreground/30 bg-muted"
        >
          <span
            className="block h-full bg-destructive"
            style={{ animationDuration: `${warningMs}ms` }}
          />
        </div>
      </div>
    </div>
  )
}

export type BuddyConfiscatedSlipProps = {
  secondsLeft: number
  totalSeconds: number
  className?: string
}

/**
 * "Buddy zabt" paper slip shown while the teacher holds the buddy. The single
 * sr-only live region announces the change once; this visible slip is a status
 * note with live updates off so the countdown ticks stay quiet. Non-blocking.
 */
export function BuddyConfiscatedSlip({
  secondsLeft,
  totalSeconds,
  className,
}: BuddyConfiscatedSlipProps) {
  const ratio =
    totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0
  return (
    <div
      data-slot="cheater-buddy-confiscated"
      data-state="confiscated"
      role="status"
      aria-live="off"
      className={cn(
        'pointer-events-none flex w-full min-w-0 items-start gap-2.5 rounded-lg border-2 border-foreground/80 bg-paper px-3 py-2.5 text-foreground shadow-ink sm:w-[22rem]',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-2 text-hl-ink shadow-ink"
      >
        <LockIcon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-display text-sm leading-tight text-foreground">
            {copy.quiz.buddyCaughtTitle}
          </p>
          <span
            data-slot="cheater-buddy-confiscated-stamp"
            className="inline-flex shrink-0 -rotate-3 items-center rounded-sm border-2 border-destructive bg-paper px-1.5 py-px font-hand text-[0.65rem] leading-tight font-bold tracking-wide text-destructive uppercase"
          >
            {copy.quiz.buddyConfiscatedTitle}
          </span>
        </div>
        <p className="font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.quiz.buddyConfiscatedBody.replace('{seconds}', String(secondsLeft))}
        </p>
        <div className="flex min-w-0 items-center gap-2">
          <div
            aria-hidden="true"
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full border border-foreground/30 bg-muted"
          >
            <span
              className="block h-full w-full origin-left rounded-full bg-destructive transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{ transform: `scaleX(${ratio})` }}
            />
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 font-mono text-[0.68rem] font-bold text-destructive tabular-nums"
          >
            {secondsLeft}s
          </span>
        </div>
      </div>
    </div>
  )
}

export type CheaterBuddyProps = {
  question: QuizQuestion | null
  /** Current question already revealed; the buddy becomes a cheerleader. */
  revealed?: boolean
  /** The learner is done with the whole paper. */
  done?: boolean
  /** Pause patrols while an exam dialog or overlay is open. */
  paused?: boolean
  /** Called when the buddy directly reveals the correct answer (caps points). */
  onDirectAnswer?: () => void
  className?: string
}

export function CheaterBuddy({
  question,
  revealed = false,
  done = false,
  paused = false,
  onDirectAnswer,
  className,
}: CheaterBuddyProps) {
  const { reduced } = useMotionPrefs()
  const inputId = useId()
  const messagesId = useId()
  const panelId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const hideButtonRef = useRef<HTMLButtonElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const pressureRef = useRef(0)
  const revealedOnceRef = useRef(false)
  const interruptedRef = useRef(false)
  const focusInputOnOpenRef = useRef(false)
  const focusLauncherOnCloseRef = useRef(false)
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<BuddyMessage[]>([])
  const [phase, setPhase] = useState<TeacherPhase>('calm')
  const [safeCount, setSafeCount] = useState(0)
  const [cooldownLeft, setCooldownLeft] = useState(0)
  const [stream, setStream] = useState<{ id: string; full: string } | null>(null)

  const active = !done && Boolean(question)

  const appendBuddyMessage = useCallback((text: string) => {
    setMessages((current) => [...current, { id: nextMessageId(), role: 'buddy', text }])
  }, [])

  const openPanel = useCallback(() => {
    focusInputOnOpenRef.current = true
    setOpen(true)
  }, [])

  const closePanel = useCallback(() => {
    focusLauncherOnCloseRef.current = true
    setOpen(false)
  }, [])

  const hideBuddy = useCallback(() => {
    if (phase !== 'warning') return
    haptic('tap')
    setOpen(false)
    setPhase('watching')
  }, [phase])

  // A dialog or leave confirmation cancels an active patrol without punishing.
  useEffect(() => {
    if (!paused) return
    if (phase === 'warning' || phase === 'watching' || phase === 'caught') {
      setPhase('calm')
    }
  }, [paused, phase])

  // Patrol only runs while the panel is open: a learner who never opens
  // Cheater Buddy is never warned, caught or confiscated. Closing the panel in
  // calm cancels the visit and reopening starts a fresh random timer.
  useEffect(() => {
    if (!active || paused || !open || phase !== 'calm') return
    let cancelled = false
    let timer: number | undefined
    const tick = () => {
      if (cancelled) return
      if (document.visibilityState === 'hidden') {
        timer = window.setTimeout(tick, 1_500)
        return
      }
      haptic('tap')
      setPhase('warning')
    }
    timer = window.setTimeout(tick, randomBetween(PATROL_MIN_MS, PATROL_MAX_MS))
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [active, paused, open, phase])

  // Warning: a few seconds to hide. Hiding switches to watching; the warning
  // timer itself expiring means the buddy was still out and gets caught.
  useEffect(() => {
    if (phase !== 'warning') return
    const timer = window.setTimeout(() => {
      setOpen(false)
      setPhase('caught')
    }, WARNING_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'watching') return
    const timer = window.setTimeout(() => {
      setSafeCount((count) => count + 1)
      haptic('success')
      appendBuddyMessage(copy.quiz.buddyReturned)
      focusLauncherOnCloseRef.current = true
      setPhase('calm')
    }, WATCH_MS)
    return () => window.clearTimeout(timer)
  }, [phase, appendBuddyMessage])

  useEffect(() => {
    if (phase !== 'caught') return
    const timer = window.setTimeout(() => {
      setCooldownLeft(Math.ceil(COOLDOWN_MS / 1000))
      setPhase('confiscated')
    }, WATCH_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  // Caught: cut an in-flight whisper and mark it interrupted.
  useEffect(() => {
    if (phase !== 'caught' || !stream) return
    const streamId = stream.id
    interruptedRef.current = true
    setMessages((current) =>
      current.map((message) =>
        message.id === streamId
          ? {
              ...message,
              text: message.text.length > 0 ? `${message.text.trimEnd()}…` : '…',
              streaming: false,
            }
          : message,
      ),
    )
    setStream(null)
  }, [phase, stream])

  // Confiscation countdown and Buddy's return.
  useEffect(() => {
    if (phase !== 'confiscated') return
    const until = Date.now() + COOLDOWN_MS
    setCooldownLeft(Math.ceil(COOLDOWN_MS / 1000))
    const ticker = window.setInterval(() => {
      setCooldownLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)))
    }, 250)
    const timer = window.setTimeout(() => {
      window.clearInterval(ticker)
      setCooldownLeft(0)
      appendBuddyMessage(
        interruptedRef.current ? copy.quiz.buddyInterrupted : copy.quiz.buddyReturnedCaught,
      )
      interruptedRef.current = false
      focusLauncherOnCloseRef.current = true
      setPhase('calm')
    }, COOLDOWN_MS)
    return () => {
      window.clearInterval(ticker)
      window.clearTimeout(timer)
    }
  }, [phase, appendBuddyMessage])

  // Streaming reveal: character-safe chunks with a short initial pause.
  useEffect(() => {
    if (!stream) return
    const chars = Array.from(stream.full)
    const total = chars.length
    const finish = () => {
      setMessages((current) =>
        current.map((message) =>
          message.id === stream.id
            ? { ...message, text: stream.full, streaming: false }
            : message,
        ),
      )
      setStream(null)
    }
    if (reduced || total === 0) {
      finish()
      return
    }
    const streamDuration = Math.min(STREAM_MAX_MS, Math.max(STREAM_MIN_MS, total * 13))
    const ticks = Math.max(1, Math.round(streamDuration / STREAM_TICK_MS))
    const step = Math.max(1, Math.ceil(total / ticks))
    let shown = 0
    let cancelled = false
    let timer: number | undefined
    const tick = () => {
      if (cancelled) return
      if (document.visibilityState === 'hidden') {
        timer = window.setTimeout(tick, STREAM_TICK_MS * 3)
        return
      }
      shown = Math.min(total, shown + step)
      const partial = chars.slice(0, shown).join('')
      const finished = shown >= total
      setMessages((current) =>
        current.map((message) =>
          message.id === stream.id
            ? { ...message, text: partial, streaming: !finished }
            : message,
        ),
      )
      if (finished) {
        setStream(null)
        return
      }
      timer = window.setTimeout(tick, STREAM_TICK_MS)
    }
    timer = window.setTimeout(tick, 140)
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [stream, reduced])

  // The warning takes focus so Enter or Space hides instantly.
  useEffect(() => {
    if (phase !== 'warning') return
    hideButtonRef.current?.focus({ preventScroll: true })
  }, [phase])

  // Opening the panel focuses the input on desktop pointers only; phones keep
  // the keyboard down so the paper stays visible.
  useEffect(() => {
    if (!open || phase !== 'calm' || !focusInputOnOpenRef.current) return
    focusInputOnOpenRef.current = false
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      inputRef.current?.focus({ preventScroll: true })
    } else {
      panelRef.current?.focus({ preventScroll: true })
    }
  }, [open, phase])

  // Closing returns focus to the launcher pill so keyboard users stay anchored.
  useEffect(() => {
    if (phase !== 'calm' || open || !focusLauncherOnCloseRef.current) return
    focusLauncherOnCloseRef.current = false
    launcherRef.current?.focus({ preventScroll: true })
  }, [open, phase])

  // Esc hides during a warning and closes the panel while calm.
  useEffect(() => {
    if (paused) return
    if (!(phase === 'warning' || (phase === 'calm' && open))) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      if (phase === 'warning') hideBuddy()
      else closePanel()
    }
    // Capture phase: Base UI controls can stop Escape before it bubbles to window.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [phase, open, paused, hideBuddy, closePanel])

  const lastMessageLength =
    messages.length > 0 ? (messages[messages.length - 1]?.text.length ?? 0) : 0
  useEffect(() => {
    if (!open || phase !== 'calm') return
    const node = listRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [open, phase, messages.length, lastMessageLength])

  if (done || !question) return null

  const replyFor = (text: string): string => {
    const force = FORCE_PATTERN.test(text)
    pressureRef.current += force ? 2 : 1
    const pressure = pressureRef.current
    if (revealed && pressure < 3) return copy.quiz.buddyAlready
    if (pressure >= 3) {
      const letter = optionLetter(question, question.correctId)
      const correct = question.options.find((option) => option.id === question.correctId)
      const reply = revealedOnceRef.current
        ? copy.quiz.buddyRevealAgain
        : copy.quiz.buddyReveal
      if (!revealedOnceRef.current) {
        revealedOnceRef.current = true
        if (!revealed) onDirectAnswer?.()
      }
      return reply
        .replace('{letter}', letter)
        .replace('{answer}', correct?.text ?? '')
    }
    if (pressure === 2) {
      const wrongs = question.options.filter((option) => option.id !== question.correctId)
      const picked = wrongs[(pressure - 2) % Math.max(1, wrongs.length)] ?? wrongs[0]
      if (!picked) return copy.quiz.buddyNudge.replace('{nudge}', question.nudge)
      const letter = optionLetter(question, picked.id)
      const wrong = picked.whyWrong
        ? `(${letter}) ${picked.text}, kyunki ${picked.whyWrong}`
        : `(${letter}) ${picked.text}`
      return copy.quiz.buddyEliminate.replace('{wrong}', wrong)
    }
    return copy.quiz.buddyNudge.replace('{nudge}', question.nudge)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (phase !== 'calm' || stream) return
    const trimmed = input.trim().slice(0, BUDDY_INPUT_MAX)
    if (!trimmed) return
    const reply = replyFor(trimmed)
    const userId = nextMessageId()
    const buddyId = nextMessageId()
    setMessages((current) => [
      ...current,
      { id: userId, role: 'user', text: trimmed },
      {
        id: buddyId,
        role: 'buddy',
        text: reduced ? reply : '',
        ...(reduced ? {} : { streaming: true }),
      },
    ])
    setInput('')
    if (!reduced) setStream({ id: buddyId, full: reply })
  }

  const busy = stream !== null
  const overlayMode: InvigilatorMode | null =
    phase === 'warning'
      ? 'warning'
      : phase === 'watching'
        ? 'watching'
        : phase === 'caught'
          ? 'caught'
          : null
  const hiddenForTeacher = phase === 'watching' || phase === 'caught'
  const headerStatus = busy
    ? copy.quiz.buddyStreaming
    : safeCount > 0
      ? copy.quiz.buddySaves.replace('{count}', String(safeCount))
      : copy.quiz.buddyTagline

  return (
    <>
      <InvigilatorOverlay mode={overlayMode} reduced={reduced} warningMs={WARNING_MS} />
      <p
        role={phase === 'caught' ? 'alert' : 'status'}
        aria-live={phase === 'caught' ? 'assertive' : 'polite'}
        className="sr-only"
      >
        {phase === 'warning'
          ? copy.quiz.buddyWarningAria
          : phase === 'watching'
            ? copy.quiz.buddyWatchingAria
            : phase === 'caught'
              ? copy.quiz.buddyCaughtAria
              : phase === 'confiscated'
                ? copy.quiz.buddyCaughtBody
                : busy
                  ? copy.quiz.buddyStreaming
                  : ''}
      </p>

      {!hiddenForTeacher ? (
        <div
          data-slot="cheater-buddy-dock"
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-0 z-composer mx-auto flex w-full max-w-6xl justify-end px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-5',
            className,
          )}
        >
          <div className="relative flex w-full min-w-0 justify-end sm:w-auto">
            {phase === 'confiscated' ? (
              <motion.div
                key="confiscated"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={
                  reduced ? { duration: duration.fast, ease: ease.out } : spring.gentle
                }
                className="flex w-full min-w-0 origin-bottom-right justify-end sm:w-auto"
              >
                <BuddyConfiscatedSlip
                  secondsLeft={cooldownLeft}
                  totalSeconds={Math.ceil(COOLDOWN_MS / 1000)}
                />
              </motion.div>
            ) : phase === 'warning' ? (
              <motion.div
                key="warning"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={
                  reduced ? { duration: duration.fast, ease: ease.out } : spring.snappy
                }
                className="flex w-full min-w-0 origin-bottom-right justify-end sm:w-auto"
              >
                <BuddyWarningCard
                  warningMs={WARNING_MS}
                  onHide={hideBuddy}
                  hideButtonRef={hideButtonRef}
                />
              </motion.div>
            ) : open ? (
              <motion.aside
                ref={panelRef}
                key="panel"
                tabIndex={-1}
                id={panelId}
                aria-label={copy.quiz.buddyAria}
                data-slot="cheater-buddy"
                data-state={phase}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={
                  reduced ? { duration: duration.fast, ease: ease.out } : spring.gentle
                }
                className="pointer-events-auto flex w-full min-w-0 origin-bottom-right flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink outline-none sm:w-[22rem]"
              >
                <div className="flex min-w-0 items-center gap-2 border-b-2 border-dashed border-rule/80 px-2.5 py-2">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
                  >
                    <BuddyAvatar className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="min-w-0 truncate font-display text-sm leading-tight">
                      {copy.quiz.buddyTitle}
                    </span>
                    <span
                      className={cn(
                        'min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground',
                        busy && 'text-foreground',
                        !busy && safeCount > 0 && 'text-success',
                      )}
                    >
                      {headerStatus}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={closePanel}
                    aria-label={copy.quiz.buddyClose}
                    className="min-h-11 min-w-11 shrink-0 gap-1.5 rounded-lg border-foreground/70 bg-paper px-2.5 text-xs"
                  >
                    <XIcon aria-hidden="true" />
                    <span>{copy.common.close}</span>
                  </Button>
                </div>

                <div
                  ref={listRef}
                  id={messagesId}
                  role="log"
                  aria-live="polite"
                  aria-label={copy.quiz.buddyMessagesAria}
                  aria-busy={busy}
                  className="flex max-h-[min(11rem,28dvh)] min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain px-2.5 py-2"
                >
                  {messages.length === 0 ? (
                    <div className="flex min-w-0 items-start gap-1.5">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-foreground/70 bg-hl-3 text-hl-ink"
                      >
                        <BuddyAvatar className="size-3.5" />
                      </span>
                      <p className="min-w-0 flex-1 rounded-lg rounded-tl-sm border-2 border-rule/70 bg-hl-3/70 px-2.5 py-1.5 font-hand text-xs leading-snug text-foreground wrap-break-word">
                        {copy.quiz.buddyIdle}
                      </p>
                    </div>
                  ) : (
                    messages.map((message) =>
                      message.role === 'user' ? (
                        <p
                          key={message.id}
                          data-role="user"
                          className="max-w-[92%] min-w-0 self-end rounded-lg rounded-br-sm border-2 border-foreground/70 bg-sticky px-2.5 py-1.5 font-sans text-sm leading-snug text-foreground wrap-break-word"
                        >
                          {message.text}
                        </p>
                      ) : (
                        <div
                          key={message.id}
                          className="flex max-w-[96%] min-w-0 items-start gap-1.5 self-start"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-foreground/70 bg-hl-3 text-hl-ink"
                          >
                            <BuddyAvatar className="size-3.5" />
                          </span>
                          <p
                            data-role="buddy"
                            data-streaming={message.streaming ? 'true' : undefined}
                            className="min-w-0 rounded-lg rounded-tl-sm border-2 border-rule/70 bg-hl-3/70 px-2.5 py-1.5 font-hand text-sm leading-snug text-foreground wrap-break-word"
                          >
                            {message.text}
                            {message.streaming ? (
                              <span
                                aria-hidden="true"
                                className="buddy-caret ml-0.5 inline-block h-[1em] w-[0.45ch] translate-y-[0.15em] bg-foreground"
                              />
                            ) : null}
                          </p>
                        </div>
                      ),
                    )
                  )}
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="flex min-w-0 items-center gap-1.5 border-t border-dashed border-rule/80 px-2.5 pt-2 pb-2.5"
                >
                  <label htmlFor={inputId} className="sr-only">
                    {copy.quiz.buddyInputAria}
                  </label>
                  <Input
                    ref={inputRef}
                    id={inputId}
                    value={input}
                    onChange={(event) =>
                      setInput(event.target.value.slice(0, BUDDY_INPUT_MAX))
                    }
                    maxLength={BUDDY_INPUT_MAX}
                    placeholder={copy.quiz.buddyPlaceholder}
                    autoComplete="off"
                    className="h-11 min-h-11 min-w-0 flex-1 text-base sm:text-sm"
                  />
                  <Button
                    type="submit"
                    size="icon-lg"
                    className="size-11 shrink-0 rounded-full"
                    aria-label={copy.quiz.buddySend}
                    disabled={busy || input.trim().length === 0}
                  >
                    <SendIcon aria-hidden="true" />
                  </Button>
                </form>
              </motion.aside>
            ) : (
              <motion.div
                key="launcher"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={
                  reduced ? { duration: duration.fast, ease: ease.out } : spring.gentle
                }
                className="flex min-w-0 max-w-full origin-bottom-right justify-end"
              >
                <BuddyLauncherPill
                  safeCount={safeCount}
                  ariaControls={panelId}
                  ariaExpanded={false}
                  buttonRef={launcherRef}
                  onClick={() => {
                    haptic('tap')
                    openPanel()
                  }}
                />
              </motion.div>
            )}
          </div>
        </div>
      ) : null}
    </>
  )
}

export default CheaterBuddy
