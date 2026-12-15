// src/features/quiz/CheaterBuddy.tsx, the exam hall's tiny cheat chatbox.
// Replies stay indirect first (nudge, then one wrong option's trap), and reveal
// the correct option once the learner pushes enough. A random teacher visit
// collapses the whole panel with an animation so attention goes back to the paper.
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ChevronDownIcon,
  GhostIcon,
  GraduationCapIcon,
  SendIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { QuizQuestion } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { spring, useMotionPrefs } from '@/lib/motion'
import { optionLetter } from './ChitsDialog'

const BUDDY_INPUT_MAX = 160
const TEACHER_VISIT_MIN_MS = 18_000
const TEACHER_VISIT_MAX_MS = 34_000
const TEACHER_STAY_MIN_MS = 7_500
const TEACHER_STAY_MAX_MS = 12_000
const FORCE_PATTERN =
  /(seedha|sidha|sidhe|direct|answer|jawab|bata\s*de|batao|bata\s*do|jaldi|please|pls|force|pakka|confirm|sahi\s*jawab|bol\s*de|reveal)/i

function randomBetween(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

type BuddyMessage = {
  id: string
  role: 'user' | 'buddy'
  text: string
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
  /** Called when the buddy directly reveals the correct answer (caps points). */
  onDirectAnswer?: () => void
  className?: string
}

export function CheaterBuddy({
  question,
  revealed = false,
  done = false,
  onDirectAnswer,
  className,
}: CheaterBuddyProps) {
  const { reduced } = useMotionPrefs()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const pressureRef = useRef(0)
  const revealedOnceRef = useRef(false)
  const [expanded, setExpanded] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<BuddyMessage[]>([])
  const [teacherHere, setTeacherHere] = useState(false)

  // Random teacher visits collapse the buddy while a question is active.
  useEffect(() => {
    if (done || !question) return
    if (teacherHere) {
      const leaveTimer = window.setTimeout(() => {
        setTeacherHere(false)
        setMessages((current) => [
          ...current,
          { id: nextMessageId(), role: 'buddy', text: copy.quiz.buddyReturned },
        ])
      }, randomBetween(TEACHER_STAY_MIN_MS, TEACHER_STAY_MAX_MS))
      return () => window.clearTimeout(leaveTimer)
    }
    const visitTimer = window.setTimeout(() => {
      setExpanded(false)
      setTeacherHere(true)
    }, randomBetween(TEACHER_VISIT_MIN_MS, TEACHER_VISIT_MAX_MS))
    return () => window.clearTimeout(visitTimer)
  }, [done, question, teacherHere])

  useEffect(() => {
    if (!expanded) return
    const node = listRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [expanded, messages])

  if (done || !question) return null

  const pushMessage = (role: BuddyMessage['role'], text: string) => {
    setMessages((current) => [...current, { id: nextMessageId(), role, text }])
  }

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
    const trimmed = input.trim().slice(0, BUDDY_INPUT_MAX)
    if (!trimmed || teacherHere) return
    pushMessage('user', trimmed)
    setInput('')
    setExpanded(true)
    pushMessage('buddy', replyFor(trimmed))
  }

  const panelMotion = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 26, scale: 0.96 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 42, scale: 0.94 },
      }

  const teacherMotion = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 22, scale: 0.96, rotate: -1 },
        animate: { opacity: 1, y: 0, scale: 1, rotate: 0 },
        exit: { opacity: 0, y: 18, scale: 0.96 },
      }

  const showMessages = expanded || messages.length > 0

  return (
    <aside
      aria-label={copy.quiz.buddyAria}
      data-slot="cheater-buddy"
      data-state={teacherHere ? 'teacher' : 'buddy'}
      data-expanded={expanded ? 'true' : 'false'}
      className={cn(
        'pointer-events-none fixed right-2.5 bottom-[max(env(safe-area-inset-bottom),0.6rem)] left-2.5 z-composer sm:right-4 sm:bottom-4 sm:left-auto sm:w-[22rem]',
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {teacherHere ? (
          <motion.div
            key="teacher"
            role="status"
            aria-live="polite"
            data-slot="cheater-buddy-teacher"
            initial={teacherMotion.initial}
            animate={teacherMotion.animate}
            exit={teacherMotion.exit}
            transition={reduced ? { duration: 0.15 } : spring.snappy}
            className="pointer-events-auto flex min-w-0 items-start gap-2.5 rounded-xl border-2 border-foreground/80 bg-hl-2 px-3 py-2.5 text-hl-ink shadow-ink"
          >
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-paper text-foreground"
            >
              <GraduationCapIcon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="font-display text-sm leading-tight text-foreground">
                {copy.quiz.buddyTeacherTitle}
              </p>
              <p className="font-hand text-xs leading-snug text-foreground/80 wrap-break-word">
                {copy.quiz.buddyTeacherBody}
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="buddy"
            data-slot="cheater-buddy-panel"
            initial={panelMotion.initial}
            animate={panelMotion.animate}
            exit={panelMotion.exit}
            transition={reduced ? { duration: 0.15 } : spring.snappy}
            className="pointer-events-auto flex min-w-0 flex-col rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink"
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={inputId}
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
                <span className="font-hand text-[0.68rem] leading-tight text-muted-foreground">
                  {copy.quiz.buddyTagline}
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
                role="log"
                aria-live="polite"
                aria-label={copy.quiz.buddyMessagesAria}
                className="flex max-h-44 min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain border-t border-dashed border-rule/70 px-2.5 py-2"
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
                      className={cn(
                        'max-w-[92%] min-w-0 rounded-lg border-2 px-2.5 py-1.5 text-sm leading-snug wrap-break-word',
                        message.role === 'user'
                          ? 'self-end border-foreground/70 bg-sticky font-sans text-foreground'
                          : 'self-start border-rule/70 bg-hl-3/70 font-hand text-foreground',
                      )}
                    >
                      {message.text}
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
                onChange={(event) => setInput(event.target.value.slice(0, BUDDY_INPUT_MAX))}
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
                disabled={input.trim().length === 0}
              >
                <SendIcon aria-hidden="true" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  )
}

export default CheaterBuddy
