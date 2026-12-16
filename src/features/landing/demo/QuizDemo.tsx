import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckIcon, LightbulbIcon, PencilIcon } from 'lucide-react'
import { cn } from 'cn'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { copy } from '@/copy'
import { haptic, spring, useMotionPrefs } from '@/lib/motion'
import { SparkBurst } from '../LandingFx'
import { demoPersona } from './shared'

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const
const OMR_CELLS = [1, 2, 3, 4, 5] as const

export function QuizDemo() {
  const q = copy.landing.demo.quiz
  const sharma = demoPersona('sharma-ji-ka-beta')
  const [picked, setPicked] = useState<string | null>(null)
  const [hintOpen, setHintOpen] = useState(false)
  const solved = picked === q.correctId
  const { reduced } = useMotionPrefs()

  return (
    <div data-slot="landing-demo-quiz" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe7eb] px-2.5 py-1 font-hand text-xs font-bold text-[#8b2032]">
            <span aria-hidden="true" className="size-2 rounded-full bg-[#e14b61]" />
            {q.centre}
          </span>
          <span className="hidden min-w-0 truncate text-xs font-medium text-ld-muted sm:inline">
            {q.subject}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-expanded={hintOpen}
            onClick={() => {
              setHintOpen((value) => !value)
              haptic('tap')
            }}
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 font-hand text-[11px] font-bold transition-colors sm:min-h-8 sm:px-2.5',
              hintOpen
                ? 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]'
                : 'border-ld-line bg-white text-ld-muted hover:border-ld-ink/30 hover:bg-ld-card hover:text-ld-ink',
            )}
          >
            <LightbulbIcon aria-hidden="true" className="size-3.5" />
            {hintOpen ? q.hintHide : q.hintShow}
          </button>
          <span className="hidden font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase xl:inline">
            {q.meta}
          </span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_188px]">
        <div className="relative flex min-w-0 flex-col rounded-2xl border-2 border-ld-ink/15 bg-white p-3.5 shadow-[0_18px_38px_-26px_rgba(16,34,82,0.5)] sm:p-5">
          <SparkBurst active={solved} />
          <div className="flex items-center justify-between gap-2">
            <p className="font-hand text-xs font-bold text-ld-muted">
              {copy.landing.hero.tabs.quiz} · {q.subject}
            </p>
            <motion.span
              key={solved ? 'solved' : 'idle'}
              animate={
                solved && !reduced ? { scale: [1, 1.18, 1], rotate: [0, -5, 0] } : { scale: 1 }
              }
              transition={spring.bouncy}
              className={cn(
                'rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold',
                solved
                  ? 'border-[#28845a]/40 bg-[#dcf6e7] text-[#14603e]'
                  : 'border-ld-line bg-ld-card text-ld-muted',
              )}
            >
              {solved ? q.score : '0'}
            </motion.span>
          </div>
          <p className="mt-2 text-[15px] leading-snug font-bold tracking-tight sm:text-lg">
            {q.question}
          </p>

          <AnimatePresence initial={false}>
            {hintOpen ? (
              <motion.p
                key="quiz-hint"
                initial={reduced ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: reduced ? 0 : 0.18 }}
                className="mt-2.5 overflow-hidden rounded-xl border border-ld-lemon bg-ld-lemon/45 px-3 py-2 font-mono text-[11px] leading-snug font-semibold text-[#6b5200] sm:text-xs"
              >
                {q.hint}
              </motion.p>
            ) : null}
          </AnimatePresence>

          <div
            role="group"
            aria-label={q.subject}
            className="mt-3.5 grid gap-2 sm:grid-cols-2"
          >
            {q.options.map((option, index) => {
              const isCorrect = option.id === q.correctId
              const isPicked = picked === option.id
              const wrongPick = isPicked && !isCorrect
              const showCorrect = solved && isCorrect
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={solved}
                  aria-pressed={isPicked}
                  onClick={() => {
                    setPicked(option.id)
                    haptic(option.id === q.correctId ? 'success' : 'error')
                  }}
                  className={cn(
                    'flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition-[border-color,background-color,transform,opacity,box-shadow] duration-150',
                    'disabled:cursor-default',
                    !picked &&
                      'border-ld-ink/12 bg-white hover:-translate-y-0.5 hover:border-ld-ink/40 hover:shadow-[2px_2px_0_var(--ld-ink)]',
                    showCorrect &&
                      'border-[#2b8b5e] bg-[#dff5e8] text-[#145737] shadow-[2px_2px_0_#2b8b5e]',
                    wrongPick && 'border-[#d95b67] bg-[#ffe3e6] text-[#842030]',
                    picked &&
                      !showCorrect &&
                      !wrongPick &&
                      'border-ld-ink/8 bg-white/55 text-ld-muted opacity-65',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-md border-2 font-mono text-[11px] font-bold',
                      showCorrect
                        ? 'border-[#2b8b5e] bg-white text-[#145737]'
                        : wrongPick
                          ? 'border-[#d95b67] bg-white text-[#842030]'
                          : 'border-ld-ink/20 bg-ld-card text-ld-ink',
                    )}
                  >
                    {showCorrect ? '✓' : wrongPick ? '×' : OPTION_KEYS[index]}
                  </span>
                  <span className="min-w-0 wrap-break-word">{option.text}</span>
                </button>
              )
            })}
          </div>

          <p
            aria-live="polite"
            className={cn(
              'mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed sm:text-[13px]',
              !picked && 'border-dashed border-ld-line bg-ld-card/60 text-ld-muted',
              picked && solved && 'border-[#2b8b5e]/25 bg-[#effaf4] text-[#145737]',
              picked && !solved && 'border-[#d95b67]/25 bg-[#fff5f6] text-[#842030]',
            )}
          >
            {!picked ? q.pickHint : solved ? q.correct : q.wrong}
            {picked && !solved ? (
              <span className="mt-1 block font-hand font-bold">{q.note}</span>
            ) : null}
          </p>

          <div className="mt-3 flex min-h-20 flex-1 flex-col justify-center rounded-xl border border-dashed border-ld-line bg-ld-card/45 px-3 py-2.5">
            {solved ? (
              <>
                <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-ld-muted uppercase">
                  {q.solutionLabel}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {q.solutionSteps.map((step, index) => (
                    <span
                      key={step}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ld-line bg-white px-2 py-1 font-mono text-[10px] font-bold text-ld-ink sm:text-[11px]"
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-4 shrink-0 items-center justify-center rounded-full border border-ld-ink/25 bg-ld-lemon font-mono text-[8px]"
                      >
                        {index + 1}
                      </span>
                      {step}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="flex items-center justify-center gap-1.5 text-center font-hand text-[11px] leading-snug font-bold text-ld-muted sm:text-xs">
                <PencilIcon aria-hidden="true" className="size-3.5 shrink-0" />
                {q.roughNote}
              </p>
            )}
          </div>
        </div>

        <aside className="hidden min-h-0 min-w-0 flex-col justify-between gap-2 lg:flex">
          <div className="rounded-2xl border border-ld-line bg-ld-card/75 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-ld-muted uppercase">
                {q.omrLabel}
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-ld-muted">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#e14b61]" />
                {q.time}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-1">
              {OMR_CELLS.map((cell) => {
                const done = cell === 1 || (cell === 2 && solved)
                const active = cell === 2 && !solved
                return (
                  <span
                    key={cell}
                    aria-hidden="true"
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold',
                      done && 'border-[#2b8b5e] bg-[#dff5e8] text-[#145737]',
                      active && 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[1.5px_1.5px_0_var(--ld-ink)]',
                      !done && !active && 'border-ld-ink/15 bg-white text-ld-muted',
                    )}
                  >
                    {done ? <CheckIcon className="size-3" strokeWidth={3} /> : cell}
                  </span>
                )
              })}
            </div>
            <p className="mt-2 font-hand text-[10px] leading-snug font-bold text-ld-muted">
              {q.meta}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[3px_3px_0_var(--ld-ink)]">
            <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-ld-muted uppercase">
              {q.reportTitle}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-full border-2 font-mono text-[11px] font-bold',
                  solved
                    ? 'border-[#2b8b5e] bg-[#dff5e8] text-[#145737]'
                    : 'border-ld-ink/20 bg-ld-card text-ld-muted',
                )}
              >
                {solved ? q.reportScore : '?'}
              </span>
              <div className="min-w-0">
                {solved ? (
                  <>
                    <p className="text-xs leading-tight font-bold">{q.reportNote}</p>
                    <p className="mt-0.5 text-[10px] leading-snug text-ld-muted">{q.reportDone}</p>
                  </>
                ) : (
                  <p className="text-[10px] leading-snug text-ld-muted">{q.reportIdle}</p>
                )}
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 border-t border-dashed border-ld-line pt-2">
              <PersonaAvatar persona={sharma} size="sm" interactive />
              <span className="min-w-0 font-hand text-[10px] leading-tight font-bold text-ld-muted">
                {sharma.name}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
