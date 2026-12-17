// src/features/quiz/CheaterBuddy.tsx, the exam hall's tiny cheat chatbox.
// Replies stay indirect first (nudge, then one wrong option's trap), and reveal
// the correct option once the learner pushes enough. A random teacher visit
// collapses the whole panel with an animation so attention goes back to the paper.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ChevronDownIcon,
  EyeOffIcon,
  GhostIcon,
  LockIcon,
  SendIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { QuizQuestion } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { optionLetter } from './ChitsDialog'
import { InvigilatorOverlay } from './InvigilatorOverlay'
import type { InvigilatorMode } from './InvigilatorOverlay'

const BUDDY_INPUT_MAX = 160
const PATROL_MIN_MS = 14_000
const PATROL_MAX_MS = 28_000
const WARNING_MS = 3_200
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
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const hideButtonRef = useRef<HTMLButtonElement>(null)
  const pressureRef = useRef(0)
  const revealedOnceRef = useRef(false)
  const hiddenRef = useRef(false)
  const interruptedRef = useRef(false)
  const pendingHideFocusRef = useRef(false)
  const [expanded, setExpanded] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<BuddyMessage[]>([])
  const [phase, setPhase] = useState<TeacherPhase>('calm')
  const [hiddenByUser, setHiddenByUser] = useState(false)
  const [safeCount, setSafeCount] = useState(0)
  const [cooldownLeft, setCooldownLeft] = useState(0)
  const [stream, setStream] = useState<{ id: string; full: string } | null>(null)

  const active = !done && Boolean(question)

  const appendBuddyMessage = useCallback((text: string) => {
    setMessages((current) => [...current, { id: nextMessageId(), role: 'buddy', text }])
  }, [])

  // A dialog or leave confirmation cancels an active patrol without punishing.
  useEffect(() => {
    if (!paused) return
    if (phase === 'warning' || phase === 'watching' || phase === 'caught') {
      hiddenRef.current = false
      setHiddenByUser(false)
      setPhase('calm')
    }
  }, [paused, phase])

  // Patrol schedule: calm -> warning -> watching (hidden safely) or caught.
  useEffect(() => {
    if (!active || paused || phase === 'confiscated') return
    let cancelled = false
    let timer: number | undefined
    const schedule = (delayMs: number, run: () => void) => {
      const tick = () => {
        if (cancelled) return
        if (document.visibilityState === 'hidden') {
          timer = window.setTimeout(tick, 1_500)
          return
        }
        run()
      }
      timer = window.setTimeout(tick, delayMs)
    }
    if (phase === 'calm') {
      schedule(randomBetween(PATROL_MIN_MS, PATROL_MAX_MS), () => {
        pendingHideFocusRef.current = Boolean(
          document.activeElement instanceof HTMLElement &&
            document.activeElement.closest('[data-slot="cheater-buddy"]'),
        )
        hiddenRef.current = false
        setHiddenByUser(false)
        setPhase('warning')
        haptic('tap')
      })
    } else if (phase === 'warning') {
      schedule(WARNING_MS, () => {
        const hid = hiddenRef.current
        if (!hid) haptic('error')
        setPhase(hid ? 'watching' : 'caught')
      })
    } else if (phase === 'watching') {
      schedule(WATCH_MS, () => {
        setSafeCount((count) => count + 1)
        haptic('success')
        appendBuddyMessage(copy.quiz.buddyReturned)
        hiddenRef.current = false
        setHiddenByUser(false)
        setPhase('calm')
      })
    } else if (phase === 'caught') {
      schedule(WATCH_MS, () => {
        setCooldownLeft(Math.ceil(COOLDOWN_MS / 1000))
        setPhase('confiscated')
      })
    }
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [active, paused, phase, appendBuddyMessage])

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
      setExpanded(true)
      interruptedRef.current = false
      hiddenRef.current = false
      setHiddenByUser(false)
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
    const duration = Math.min(STREAM_MAX_MS, Math.max(STREAM_MIN_MS, total * 13))
    const ticks = Math.max(1, Math.round(duration / STREAM_TICK_MS))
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

  useEffect(() => {
    if (phase !== 'warning' || !pendingHideFocusRef.current) return
    pendingHideFocusRef.current = false
    hideButtonRef.current?.focus()
  }, [phase])

  const hideBuddy = useCallback(() => {
    if (phase !== 'warning') return
    hiddenRef.current = true
    setHiddenByUser(true)
    haptic('tap')
  }, [phase])

  useEffect(() => {
    if (phase !== 'warning') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      hideBuddy()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, hideBuddy])

  const lastMessageLength =
    messages.length > 0 ? (messages[messages.length - 1]?.text.length ?? 0) : 0
  useEffect(() => {
    if (!expanded) return
    const node = listRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [expanded, messages.length, lastMessageLength])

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
    setExpanded(true)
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
  const dockVisible =
    phase === 'calm' ||
    (phase === 'warning' && !hiddenByUser) ||
    phase === 'confiscated'
  const showMessages = expanded

  return (
    <>
      <InvigilatorOverlay mode={overlayMode} reduced={reduced} />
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

      {dockVisible ? (
        <div
          data-slot="cheater-buddy-dock"
          className={cn(
            'relative z-composer mx-auto w-full max-w-6xl shrink-0 px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.6rem)] sm:px-5',
            className,
          )}
        >
          <div className="flex w-full min-w-0 justify-center sm:justify-end">
            {phase === 'confiscated' ? (
              <div
                data-slot="cheater-buddy-confiscated"
                data-state="confiscated"
                className="flex w-full min-w-0 items-start gap-2.5 rounded-xl border-2 border-margin bg-hl-2 px-3 py-2.5 text-hl-ink shadow-ink sm:w-[24rem]"
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-paper text-margin"
                >
                  <LockIcon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <p className="font-display text-sm leading-tight text-foreground">
                      {copy.quiz.buddyCaughtTitle}
                    </p>
                    <span className="font-hand text-xs font-bold text-margin">
                      {copy.quiz.buddyConfiscatedTitle}
                    </span>
                  </div>
                  <p className="font-hand text-xs leading-snug text-foreground/80">
                    {copy.quiz.buddyConfiscatedBody.replace(
                      '{seconds}',
                      String(cooldownLeft),
                    )}
                  </p>
                  <div
                    aria-hidden="true"
                    className="h-1.5 overflow-hidden rounded-full border border-foreground/30 bg-paper/70"
                  >
                    <span
                      className="block h-full rounded-full bg-margin transition-[width] duration-300 ease-out"
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(
                            100,
                            (cooldownLeft / Math.ceil(COOLDOWN_MS / 1000)) * 100,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : phase === 'warning' ? (
              <div
                data-slot="cheater-buddy-panel"
                data-phase="warning"
                className="pointer-events-auto flex w-full min-w-0 flex-col gap-2 rounded-xl border-2 border-margin bg-paper px-3 py-2.5 text-foreground shadow-ink sm:w-[24rem]"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground/80 bg-margin text-destructive-foreground"
                  >
                    <EyeOffIcon className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="font-display text-sm leading-tight">
                      {copy.quiz.buddyWarningTitle}
                    </p>
                    <p className="font-hand text-xs leading-snug text-muted-foreground">
                      {copy.quiz.buddyWarningBody}
                    </p>
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Button
                    ref={hideButtonRef}
                    type="button"
                    onClick={hideBuddy}
                    className="buddy-hide-button min-h-11 w-full px-3"
                  >
                    <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
                    {copy.quiz.buddyHideButton}
                    <span className="ml-auto font-hand text-[0.68rem] font-normal opacity-85">
                      {copy.quiz.buddyHideHint}
                    </span>
                  </Button>
                  <div
                    aria-hidden="true"
                    className="buddy-warning-drain h-1.5 overflow-hidden rounded-full border border-foreground/30 bg-muted"
                  >
                    <span
                      className="block h-full bg-margin"
                      style={{ animationDuration: `${WARNING_MS}ms` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <aside
                aria-label={copy.quiz.buddyAria}
                data-slot="cheater-buddy"
                data-state={phase}
                data-expanded={expanded ? 'true' : 'false'}
                className="pointer-events-auto flex w-full min-w-0 flex-col rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink sm:w-[24rem]"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={messagesId}
                  onClick={() => {
                    setExpanded((value) => !value)
                    if (!expanded) inputRef.current?.focus()
                  }}
                  className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-t-xl px-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-foreground/80 bg-hl-3 text-hl-ink"
                  >
                    <GhostIcon className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-display text-sm leading-tight">
                      {copy.quiz.buddyTitle}
                    </span>
                    <span
                      className={cn(
                        'font-hand text-[0.68rem] leading-tight text-muted-foreground',
                        busy && 'text-foreground',
                        !busy && safeCount > 0 && 'text-success',
                      )}
                    >
                      {busy
                        ? copy.quiz.buddyStreaming
                        : safeCount > 0
                          ? copy.quiz.buddySaves.replace('{count}', String(safeCount))
                          : copy.quiz.buddyTagline}
                    </span>
                  </span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      'size-4 shrink-0 text-muted-foreground transition-transform',
                      expanded && 'rotate-180',
                    )}
                  />
                </button>

                {showMessages ? (
                  <div
                    ref={listRef}
                    id={messagesId}
                    role="log"
                    aria-live="polite"
                    aria-label={copy.quiz.buddyMessagesAria}
                    aria-busy={busy}
                    className="flex max-h-[min(9.5rem,24dvh)] min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain border-t border-dashed border-rule/70 px-2.5 py-2"
                  >
                    {messages.length === 0 ? (
                      <p className="font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                        {copy.quiz.buddyIdle}
                      </p>
                    ) : (
                      messages.map((message) => (
                        <p
                          key={message.id}
                          data-role={message.role}
                          data-streaming={message.streaming ? 'true' : undefined}
                          className={cn(
                            'max-w-[92%] min-w-0 rounded-lg border-2 px-2.5 py-1.5 text-sm leading-snug wrap-break-word',
                            message.role === 'user'
                              ? 'self-end border-foreground/70 bg-sticky font-sans text-foreground'
                              : 'self-start border-rule/70 bg-hl-3/70 font-hand text-foreground',
                          )}
                        >
                          {message.text}
                          {message.streaming ? (
                            <span
                              aria-hidden="true"
                              className="buddy-caret ml-0.5 inline-block h-[1em] w-[0.45ch] translate-y-[0.15em] bg-foreground"
                            />
                          ) : null}
                        </p>
                      ))
                    )}
                  </div>
                ) : null}

                <form
                  onSubmit={handleSubmit}
                  className="flex min-w-0 items-center gap-1.5 px-2.5 pt-1.5 pb-2.5"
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
                    onFocus={() => setExpanded(true)}
                    maxLength={BUDDY_INPUT_MAX}
                    placeholder={copy.quiz.buddyPlaceholder}
                    autoComplete="off"
                    className="h-10 min-h-10 min-w-0 flex-1 text-base sm:text-sm"
                  />
                  <Button
                    type="submit"
                    size="icon-lg"
                    className="size-10 shrink-0 rounded-full"
                    aria-label={copy.quiz.buddySend}
                    disabled={busy || input.trim().length === 0}
                  >
                    <SendIcon aria-hidden="true" />
                  </Button>
                </form>
              </aside>
            )}
          </div>
        </div>
      ) : null}
    </>
  )
}

export default CheaterBuddy
