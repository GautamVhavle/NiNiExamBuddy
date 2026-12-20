import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  Clock3Icon,
  GraduationCapIcon,
  SendIcon,
  ShieldCheckIcon,
  TicketIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { SparkBurst } from '../LandingFx'
import { demoPersona } from './shared'

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const
const OMR_CELLS = [1, 2, 3] as const

export function QuizDemo() {
  const q = copy.landing.demo.quiz
  const nini = demoPersona('nini')
  const [picked, setPicked] = useState<string | null>(null)
  const [chitOpen, setChitOpen] = useState(false)
  const [buddyReply, setBuddyReply] = useState<string | null>(null)
  const solved = picked === q.correctId
  const { reduced } = useMotionPrefs()

  const buddyMessage = chitOpen ? q.buddy.chitMessage : (buddyReply ?? q.buddy.message)

  const reset = () => {
    setPicked(null)
    setChitOpen(false)
    setBuddyReply(null)
  }

  return (
    <div data-slot="landing-demo-quiz" className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ld-ink/80 pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-ld-ink bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]"
          >
            <GraduationCapIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col">
            <p className="font-hand text-[10px] leading-none font-bold tracking-wide text-[#c9435a] uppercase">
              {q.examKicker}
            </p>
            <p className="truncate font-display text-sm leading-tight text-ld-ink sm:text-base">
              {q.examTitle}
            </p>
            <p className="mt-0.5 font-mono text-[9px] font-medium tracking-wide text-ld-muted uppercase">
              {q.examMeta}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <motion.span
            key={solved ? 'solved' : 'idle'}
            animate={solved && !reduced ? { scale: [1, 1.12, 1] } : { scale: 1 }}
            className={cn(
              'inline-flex min-h-7 items-center rounded-full border-2 border-ld-ink px-2.5 font-mono text-[11px] font-bold shadow-[2px_2px_0_var(--ld-ink)]',
              solved ? 'bg-ld-mint text-[#114d33]' : 'bg-white text-ld-ink',
            )}
          >
            {solved ? q.scoreSolved : q.score}
          </motion.span>
          <span className="inline-flex min-h-7 items-center gap-1 rounded-full border-2 border-ld-ink bg-white px-2.5 font-mono text-[11px] font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]">
            <Clock3Icon aria-hidden="true" className="size-3.5" />
            {q.timer}
          </span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-2.5 lg:grid-cols-[180px_minmax(0,1fr)]">
        <aside
          aria-label={q.hallTicket.kicker}
          className="hidden min-w-0 flex-col gap-2 rounded-xl border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[4px_4px_0_var(--ld-ink)] lg:flex"
        >
          <div className="flex min-w-0 items-center gap-2">
            <PersonaAvatar persona={nini} size="sm" className="size-8 shrink-0" />
            <div className="min-w-0">
              <p className="font-hand text-[10px] leading-none font-bold tracking-wide text-[#c9435a] uppercase">
                {q.hallTicket.kicker}
              </p>
              <p className="mt-0.5 truncate font-hand text-sm leading-tight font-bold">
                {q.hallTicket.centre}
              </p>
            </div>
          </div>
          <div aria-hidden="true" className="border-t-2 border-dashed border-ld-line" />
          <dl className="flex min-w-0 flex-col gap-1">
            {[
              [q.hallTicket.candidate, q.hallTicket.candidateName],
              [q.hallTicket.rollNo, q.hallTicket.rollValue],
              [q.hallTicket.subject, q.hallTicket.subjectValue],
              [q.hallTicket.paper, q.hallTicket.paperValue],
              [q.hallTicket.question, q.hallTicket.questionValue],
              [q.hallTicket.time, q.hallTicket.timeValue],
              [q.hallTicket.marks, solved ? q.hallTicket.marksSolved : q.hallTicket.marksValue],
            ].map(([label, value]) => (
              <div key={label} className="flex min-w-0 items-baseline justify-between gap-2">
                <dt className="shrink-0 font-hand text-[10px] font-bold text-ld-muted">{label}</dt>
                <dd className="min-w-0 truncate font-mono text-[10px] font-semibold text-ld-ink">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div aria-hidden="true" className="border-t-2 border-dashed border-ld-line" />
          <div>
            <p className="font-hand text-[10px] font-bold text-ld-muted">{q.hallTicket.omr}</p>
            <div className="mt-1.5 flex items-center gap-2">
              {OMR_CELLS.map((cell) => {
                const done = cell === 1 || (cell === 2 && solved)
                const active = cell === 2 && !solved
                return (
                  <span
                    key={cell}
                    aria-hidden="true"
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold',
                      done && 'border-[#1d7a50] bg-ld-mint text-[#114d33]',
                      active && 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[1.5px_1.5px_0_var(--ld-ink)]',
                      !done && !active && 'border-ld-ink/20 bg-white text-ld-muted',
                    )}
                  >
                    {done ? <CheckIcon className="size-3" strokeWidth={3} /> : cell}
                  </span>
                )
              })}
            </div>
          </div>
          <p className="font-hand text-[10px] leading-snug text-ld-muted">{q.hallTicket.tip}</p>
        </aside>

        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="relative flex min-w-0 flex-col rounded-xl border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[4px_4px_0_var(--ld-ink)] sm:p-4">
            <SparkBurst active={solved} />
            <div className="flex items-center gap-2">
              <p className="shrink-0 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
                {q.meta}
              </p>
              <span aria-hidden="true" className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ld-card">
                <span
                  className={cn(
                    'block h-full rounded-full bg-ld-blue transition-[width] duration-500',
                    solved ? 'w-full' : 'w-1/3',
                  )}
                />
              </span>
              <span className="shrink-0 rounded-full border border-ld-line bg-white px-2 py-0.5 font-hand text-[10px] leading-none font-bold text-ld-muted">
                {q.conceptTag}
              </span>
            </div>

            <p className="mt-2.5 text-[15px] leading-snug font-semibold tracking-tight sm:text-base">
              {q.question}
            </p>

            <div role="group" aria-label={q.conceptTag} className="mt-3 grid gap-2">
              {q.options.map((option, index) => {
                const isCorrect = option.id === q.correctId
                const isPicked = picked === option.id
                const wrongPick = isPicked && !isCorrect
                const showCorrect = solved && isCorrect
                const dimmed = picked !== null && !showCorrect && !wrongPick
                return (
                  <motion.button
                    key={option.id}
                    type="button"
                    disabled={solved}
                    aria-pressed={isPicked}
                    animate={wrongPick && !reduced ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
                    transition={{ duration: reduced ? 0 : 0.28 }}
                    onClick={() => {
                      setPicked(option.id)
                      setBuddyReply(null)
                      haptic(option.id === q.correctId ? 'success' : 'error')
                    }}
                    className={cn(
                      'flex min-h-12 min-w-0 items-center gap-2.5 rounded-lg border-2 px-3 py-2 text-left transition-[background-color,border-color,box-shadow,opacity,transform] duration-150',
                      'disabled:cursor-default',
                      picked === null &&
                        'border-ld-ink/80 bg-white shadow-[3px_3px_0_var(--ld-ink)] hover:-translate-y-0.5 hover:bg-ld-card/50 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
                      showCorrect &&
                        'border-[#1d7a50] bg-ld-mint text-[#114d33] shadow-[3px_3px_0_#1d7a50]',
                      wrongPick &&
                        'border-[#c83a4e] bg-ld-pink text-[#842030] shadow-[3px_3px_0_#c83a4e]',
                      dimmed && 'border-ld-ink/15 bg-white/55 text-ld-muted opacity-60',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-7 shrink-0 items-center justify-center rounded-full border-2 font-display text-xs leading-none',
                        showCorrect
                          ? 'border-[#1d7a50] bg-white text-[#114d33]'
                          : wrongPick
                            ? 'border-[#c83a4e] bg-white text-[#842030]'
                            : 'border-ld-ink/80 bg-white text-ld-ink',
                      )}
                    >
                      {OPTION_KEYS[index]}
                    </span>
                    <span className="min-w-0 flex-1 text-sm leading-snug font-medium wrap-break-word">
                      {option.text}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-bold',
                        showCorrect
                          ? 'border-[#1d7a50] bg-white text-[#114d33]'
                          : wrongPick
                            ? 'border-[#c83a4e] bg-white text-[#842030]'
                            : 'border-ld-ink/20 bg-white text-ld-muted',
                      )}
                    >
                      {showCorrect ? (
                        <CheckIcon className="size-3.5" strokeWidth={3} />
                      ) : wrongPick ? (
                        <XIcon className="size-3.5" strokeWidth={3} />
                      ) : (
                        index + 1
                      )}
                    </span>
                  </motion.button>
                )
              })}
            </div>

            <p
              aria-live="polite"
              className={cn(
                'mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed sm:text-[13px]',
                picked === null && 'border-dashed border-ld-line bg-ld-card/60 text-ld-muted',
                solved && 'border-[#1d7a50]/25 bg-[#effaf4] text-[#114d33]',
                picked !== null && !solved && 'border-[#c83a4e]/25 bg-[#fff5f6] text-[#842030]',
              )}
            >
              {picked === null ? q.pickHint : solved ? q.correct : q.wrong}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ld-line pt-2.5">
              <p className="hidden font-mono text-[10px] font-medium tracking-wide text-ld-muted uppercase sm:block">
                {q.footerHint}
              </p>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-expanded={chitOpen}
                  onClick={() => {
                    setChitOpen((value) => !value)
                    setBuddyReply(null)
                    haptic('tap')
                  }}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ld-ink px-3 font-hand text-xs font-bold shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none',
                    chitOpen ? 'bg-ld-lemon text-ld-ink' : 'bg-white text-ld-ink hover:bg-ld-card',
                  )}
                >
                  <TicketIcon aria-hidden="true" className="size-3.5" />
                  {chitOpen ? q.chitsClose : q.chits}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (solved) reset()
                    else setChitOpen(true)
                    haptic('tap')
                  }}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ld-ink px-3 font-hand text-xs font-bold shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none',
                    solved
                      ? 'bg-ld-blue text-white'
                      : 'bg-ld-blue/90 text-white hover:bg-ld-blue',
                  )}
                >
                  {q.next}
                  <ArrowRightIcon aria-hidden="true" className="size-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div
            data-slot="landing-demo-buddy"
            aria-label={q.buddy.aria}
            className="rounded-xl border-2 border-ld-ink bg-white p-2.5 shadow-[4px_4px_0_var(--ld-ink)]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-ld-ink bg-ld-mint text-ld-ink"
              >
                <ShieldCheckIcon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-hand text-sm leading-none font-bold">{q.buddy.name}</p>
                <p className="mt-0.5 truncate font-mono text-[9px] tracking-wide text-ld-muted uppercase">
                  {q.buddy.subtitle}
                </p>
              </div>
              <ChevronDownIcon
                aria-hidden="true"
                className={cn(
                  'size-4 shrink-0 text-ld-muted transition-transform duration-150',
                  chitOpen && 'rotate-180',
                )}
              />
            </div>
            <AnimatePresence initial={false} mode="wait">
              <motion.p
                key={buddyMessage}
                initial={reduced ? false : { opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 3 }}
                transition={{ duration: reduced ? 0 : 0.14 }}
                aria-live="polite"
                className="mt-2 rounded-lg border border-[#1d7a50]/25 bg-ld-mint/70 px-2.5 py-1.5 font-hand text-xs leading-snug font-bold text-[#114d33]"
              >
                {buddyMessage}
              </motion.p>
            </AnimatePresence>
            <div className="mt-2 flex min-w-0 items-center gap-1.5">
              <p className="min-w-0 flex-1 truncate rounded-lg border border-ld-line bg-ld-card/60 px-2.5 py-1.5 text-xs text-ld-muted">
                {q.buddy.placeholder}
              </p>
              <button
                type="button"
                aria-label={q.buddy.ask}
                onClick={() => {
                  setChitOpen(false)
                  setBuddyReply((value) => (value ? null : q.buddy.reply))
                  haptic('tap')
                }}
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ld-blue text-white shadow-[0_6px_14px_-8px_rgba(61,91,245,0.9)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <SendIcon aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
