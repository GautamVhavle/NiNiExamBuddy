import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  SparklesIcon,
  WrenchIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { demoPersona } from './shared'
import { FeedbackStamp, Highlight, PaperSheet, type StampTone } from './app-ui'

const STAMP_TONES: readonly StampTone[] = ['ok', 'redo', 'fail']

export function ChatDemo() {
  const d = copy.landing.demo.chat
  const nini = demoPersona('nini')
  const { reduced } = useMotionPrefs()
  const [copied, setCopied] = useState(false)
  const [showAnswer, setShowAnswer] = useState(false)
  const [selectedStamp, setSelectedStamp] = useState<number | null>(null)
  const [selectedSuggestion, setSelectedSuggestion] = useState<number | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <div data-slot="landing-demo-chat" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <PersonaAvatar persona={nini} size="default" interactive className="shrink-0" />
          <div className="min-w-0">
            <p className="font-hand text-base leading-none font-bold">{d.coach}</p>
            <p className="mt-1 truncate font-mono text-[10px] tracking-wide text-ld-muted uppercase">
              {d.coachStatus}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {d.contextChips.map((chip, index) => (
            <span
              key={chip}
              className={cn(
                'inline-flex min-h-6 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide uppercase',
                index === 0
                  ? 'border-[#3d5bf5]/20 bg-[#eef2ff] text-[#2f46ba]'
                  : 'border-ld-line bg-ld-card/70 text-ld-muted',
              )}
            >
              <span
                aria-hidden="true"
                className={cn('size-1.5 rounded-full', index === 0 ? 'bg-ld-blue' : 'bg-ld-mint')}
              />
              {chip}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-end gap-1">
        <p className="ld-sticky max-w-[92%] rotate-[-0.4deg] px-3 py-2 text-[13px] leading-snug font-semibold sm:max-w-[80%] sm:text-sm">
          {d.userMessage}
        </p>
        <span className="pr-1 font-mono text-[9px] font-medium tracking-wide text-ld-muted uppercase">
          {d.userTime}
        </span>
      </div>

      <PaperSheet className="min-w-0 py-4 pr-3 pl-12 sm:pr-5 sm:pl-14">
        <div className="flex items-center justify-between gap-2">
          <p className="font-hand text-[11px] font-bold tracking-[0.08em] text-[#c9435a] uppercase">
            {d.replyKicker}
          </p>
          <span className="hidden items-center gap-1 rounded-full border border-[#c9435a]/25 bg-[#fff1f3] px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-[#a13345] uppercase sm:inline-flex">
            <SparklesIcon aria-hidden="true" className="size-2.5" />
            {d.replyBadge}
          </span>
        </div>
        <h3 className="mt-0.5 font-sans text-base leading-tight font-bold tracking-tight sm:text-lg">
          {d.replyTitle}
        </h3>
        <div className="ld-sheet-prose mt-1.5 text-[13px] sm:text-sm">
          <p>
            Har action ka ek <Highlight>{d.highlightTerm}</Highlight> hota hai. Force kabhi akeli
            nahi aati, jodi mein aati hai.
          </p>
          <p>{d.replyLines[1]}</p>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-md border-2 border-ld-ink bg-ld-lemon px-2.5 py-1 font-mono text-xs font-bold shadow-[2px_2px_0_var(--ld-ink)] sm:text-sm">
            {d.formula}
          </span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(d.formula).catch(() => undefined)
              setCopied(true)
              haptic('success')
            }}
            aria-label={d.formulaCopyAria}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 py-1 text-[10px] font-bold text-ld-muted transition-colors hover:border-ld-ink/30 hover:bg-ld-card hover:text-ld-ink sm:min-h-8"
          >
            {copied ? (
              <CheckIcon aria-hidden="true" className="size-3 text-[#1d7a50]" />
            ) : (
              <CopyIcon aria-hidden="true" className="size-3" />
            )}
            {copied ? d.copyDone : d.copyLabel}
          </button>
        </div>

        <div className="ld-sheet-prose mt-2 text-[13px] sm:text-sm">
          <p>
            <span className="font-hand font-bold">{d.hookLabel}</span>{' '}
            <Highlight>{d.hook}</Highlight>
          </p>
        </div>

        <div className="mt-2.5 rounded-xl border border-dashed border-ld-line bg-white/85 px-2.5 py-2">
          <div className="ld-sheet-prose text-xs sm:text-[13px]">
            <p>
              <span className="font-hand font-bold">{d.checkLabel}</span> {d.check}
            </p>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={showAnswer}
              onClick={() => {
                setShowAnswer((value) => !value)
                haptic('tap')
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-ld-ink/20 bg-white px-3 py-1 text-[11px] font-bold text-ld-ink transition-colors hover:border-ld-ink/40 hover:bg-ld-lemon/50 sm:min-h-8 sm:px-2.5"
            >
              {showAnswer ? (
                <EyeOffIcon aria-hidden="true" className="size-3.5" />
              ) : (
                <EyeIcon aria-hidden="true" className="size-3.5" />
              )}
              {showAnswer ? d.answerHide : d.answerReveal}
            </button>
            <AnimatePresence initial={false}>
              {showAnswer ? (
                <motion.span
                  key="check-answer"
                  initial={reduced ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: reduced ? 0 : 0.16 }}
                  className="min-w-0 rounded-lg bg-ld-mint/70 px-2 py-1 text-[11px] leading-snug font-semibold text-[#114d33] sm:text-xs"
                >
                  {d.checkAnswer}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </PaperSheet>

      <div
        role="group"
        aria-label={copy.stamps.ariaLabel}
        className="flex flex-wrap items-center gap-2 max-sm:gap-1.5"
      >
        {d.stamps.map((stamp, index) => {
          const selected = selectedStamp === index
          return (
            <FeedbackStamp
              key={stamp}
              tone={STAMP_TONES[index % STAMP_TONES.length] ?? 'ok'}
              pressed={selected}
              onClick={() => {
                setSelectedStamp((value) => (value === index ? null : index))
                haptic('tap')
              }}
              className={cn(
                index === 0 && '-rotate-2',
                index === 1 && 'rotate-1',
                index === 2 && '-rotate-1',
                selected && 'rotate-0',
              )}
            >
              {stamp}
            </FeedbackStamp>
          )
        })}
      </div>
      <div aria-live="polite" className="min-h-4">
        <AnimatePresence mode="wait">
          {selectedStamp !== null ? (
            <motion.p
              key={selectedStamp}
              initial={reduced ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
              transition={{ duration: reduced ? 0 : 0.14 }}
              className="font-hand text-xs leading-snug font-bold text-ld-muted"
            >
              {d.stampReplies[selectedStamp]}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="font-hand text-xs font-bold text-ld-muted">{d.suggestionsLabel}</p>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {d.suggestions.map((suggestion, index) => {
            const selected = selectedSuggestion === index
            return (
              <button
                key={suggestion}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setSelectedSuggestion((value) => (value === index ? null : index))
                  haptic('tap')
                }}
                className={cn(
                  'min-h-9 max-w-full truncate rounded-[6px] border-2 border-ld-ink bg-ld-lemon px-2.5 py-1 font-hand text-xs leading-snug font-bold shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5',
                  index === 0 ? '-rotate-1' : 'rotate-1 bg-ld-pink',
                  selected && 'translate-x-0.5 translate-y-0.5 shadow-none',
                )}
              >
                {suggestion}
              </button>
            )
          })}
        </div>
        <div aria-live="polite" className="min-h-4">
          <AnimatePresence mode="wait">
            {selectedSuggestion !== null ? (
              <motion.p
                key={selectedSuggestion}
                initial={reduced ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: reduced ? 0 : 0.14 }}
                className="font-hand text-xs leading-snug font-bold text-ld-muted"
              >
                {d.suggestionReplies[selectedSuggestion]}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-auto flex min-w-0 flex-col gap-1.5 rounded-2xl border-2 border-ld-ink/15 bg-white p-1.5 shadow-[0_12px_26px_-22px_rgba(16,34,82,0.55)]">
        <div className="flex min-w-0 items-center gap-2 px-1.5 pt-1">
          <p className="min-w-0 flex-1 truncate text-[13px] text-ld-muted">{d.input}</p>
          <span className="hidden shrink-0 font-mono text-[9px] font-medium tracking-wide text-ld-muted/80 uppercase sm:inline">
            {d.attach}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            title={d.attachLabel}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ld-line bg-ld-card text-ld-muted"
          >
            <PlusIcon className="size-4" />
          </span>
          <span
            aria-hidden="true"
            title={d.toolsLabel}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ld-line bg-ld-card text-ld-muted"
          >
            <WrenchIcon className="size-3.5" />
          </span>
          <span className="ml-auto hidden min-w-0 items-center gap-1 rounded-full border border-ld-line bg-ld-card/70 py-0.5 pr-1.5 pl-1 sm:inline-flex">
            <PersonaAvatar persona={nini} size="sm" className="size-6" />
            <span className="max-w-20 truncate font-hand text-[11px] leading-none font-bold">
              {d.personaChip}
            </span>
            <ChevronDownIcon aria-hidden="true" className="size-3 shrink-0 text-ld-muted" />
          </span>
          <span className="hidden items-center gap-1 rounded-full border border-ld-line bg-ld-card/70 px-2 py-1 font-mono text-[10px] font-semibold text-ld-muted sm:inline-flex">
            {d.tierChip}
            <ChevronDownIcon aria-hidden="true" className="size-3 shrink-0" />
          </span>
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ld-blue text-white shadow-[0_6px_14px_-8px_rgba(61,91,245,0.9)]"
          >
            <ArrowUpIcon className="size-4" strokeWidth={2.6} />
          </span>
        </div>
      </div>
    </div>
  )
}
