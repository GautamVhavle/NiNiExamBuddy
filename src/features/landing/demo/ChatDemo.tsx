import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'

const STAMP_TONES = ['bg-ld-mint', 'bg-ld-sky', 'bg-ld-pink'] as const

export function ChatDemo() {
  const d = copy.landing.demo.chat
  const { reduced } = useMotionPrefs()
  const [copied, setCopied] = useState(false)
  const [showAnswer, setShowAnswer] = useState(false)
  const [selectedStamp, setSelectedStamp] = useState<number | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <div data-slot="landing-demo-chat" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <Mascot size="default" mood="default" interactive />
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
              className={cn(
                'size-1.5 rounded-full',
                index === 0 ? 'bg-ld-blue' : 'bg-ld-mint',
              )}
            />
            {chip}
          </span>
        ))}
      </div>

      <div className="flex justify-end">
        <p className="ld-sticky max-w-[90%] rotate-[-0.3deg] px-3 py-2 text-[13px] leading-snug font-semibold sm:max-w-[78%] sm:text-sm">
          {d.userMessage}
        </p>
      </div>

      <div className="ld-ruled relative min-w-0 rounded-2xl border border-ld-line px-3.5 py-3 pl-7 shadow-[0_16px_34px_-28px_rgba(16,34,82,0.55)] sm:px-5 sm:pl-9">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-4 w-px bg-[#ff8194] sm:left-5"
        />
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
        <p className="mt-2 text-[13px] leading-relaxed sm:text-sm">{d.replyLines[0]}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed sm:text-sm">{d.replyLines[1]}</p>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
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

        <p className="mt-2.5 text-[13px] leading-relaxed sm:text-sm">
          <span className="font-hand font-bold">{d.hookLabel}:</span> {d.hook}
        </p>

        <div className="mt-2.5 rounded-xl border border-dashed border-ld-line bg-white/80 px-2.5 py-2">
          <p className="text-xs leading-relaxed sm:text-[13px]">
            <span className="font-hand font-bold">{d.checkLabel}:</span> {d.check}
          </p>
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
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {d.stamps.map((stamp, index) => {
          const selected = selectedStamp === index
          return (
            <button
              key={stamp}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setSelectedStamp((value) => (value === index ? null : index))
                haptic('tap')
              }}
              className={cn(
                'ld-stamp ld-stamp-btn cursor-pointer',
                STAMP_TONES[index % STAMP_TONES.length],
                selected && 'ld-stamp-on',
              )}
            >
              {stamp}
            </button>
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

      <div className="mt-auto flex items-center gap-2 rounded-2xl border-2 border-ld-ink/15 bg-white p-1.5 pl-2 shadow-[0_12px_26px_-22px_rgba(16,34,82,0.55)]">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ld-line bg-ld-card text-ld-muted"
        >
          <PlusIcon className="size-4" />
        </span>
        <p className="min-w-0 flex-1 truncate text-[13px] text-ld-muted">{d.input}</p>
        <span className="hidden shrink-0 font-hand text-[11px] font-bold text-ld-muted xl:inline">
          {d.attach}
        </span>
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ld-blue text-white shadow-[0_6px_14px_-8px_rgba(61,91,245,0.9)]"
        >
          <ArrowUpIcon className="size-4" strokeWidth={2.6} />
        </span>
      </div>
    </div>
  )
}
