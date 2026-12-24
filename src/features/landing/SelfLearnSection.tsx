// SelfLearnSection.tsx, landing section for self-learning (docs/design-system.md
// §7 Landing): NiNi occasionally asks one tiny question and remembers the
// answer per chat, folder or everywhere. The right-hand demo is interactive
// with a tap and keyboard; reduced motion fades only.
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  CheckIcon,
  FolderIcon,
  Globe2Icon,
  MessageSquareIcon,
  RotateCcwIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { SparkBurst } from './LandingFx'
import { PixelFlower, PixelSparkle } from './LandingBits'
import { Reveal, SectionHead } from './LandingSections'

const POINT_TONES = ['bg-ld-lemon', 'bg-ld-sky', 'bg-ld-mint'] as const
const SCOPE_ICONS = [MessageSquareIcon, FolderIcon, Globe2Icon] as const

export function SelfLearnSection() {
  const s = copy.landing.selfLearn
  const { reduced } = useMotionPrefs()
  const [pickedId, setPickedId] = useState<string | null>(null)
  const picked = s.demo.options.find((option) => option.id === pickedId) ?? null

  return (
    <section
      id="self-learning"
      aria-labelledby="landing-self-learning-title"
      className="ld-section"
    >
      <div className="ld-wrap">
        <Reveal>
          <SectionHead
            kicker={s.eyebrow}
            title={s.title}
            description={s.description}
            id="landing-self-learning-title"
          />
        </Reveal>

        <div className="mt-10 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-stretch">
          <Reveal>
            <article
              data-slot="landing-self-learn-points"
              className="relative flex h-full min-w-0 flex-col gap-5 overflow-hidden rounded-[28px] border-2 border-ld-ink bg-[#fffdf8] p-5 shadow-[6px_6px_0_var(--ld-ink)] sm:p-7"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-12 size-32 rounded-full border-2 border-ld-ink/10 bg-ld-lemon/60"
              />
              <ul className="relative flex min-w-0 flex-col gap-3">
                {s.points.map((point, index) => (
                  <li
                    key={point.title}
                    data-slot="landing-self-learn-point"
                    className="flex min-w-0 items-start gap-3 rounded-2xl border border-ld-line bg-ld-card/65 p-3.5"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-xl border-2 border-ld-ink text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]',
                        POINT_TONES[index % POINT_TONES.length],
                      )}
                    >
                      <SparklesIcon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base leading-snug font-semibold tracking-[-0.02em] sm:text-lg">
                        {point.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-ld-muted">{point.body}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="relative mt-auto flex min-w-0 flex-col gap-3">
                <div className="min-w-0">
                  <p className="font-hand text-base font-bold text-ld-ink">{s.scopeTitle}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ld-muted sm:text-sm">
                    {s.scopeNote}
                  </p>
                </div>
                <ul className="grid min-w-0 gap-2 sm:grid-cols-3">
                  {s.scopes.map((scope, index) => {
                    const Icon = SCOPE_ICONS[index % SCOPE_ICONS.length] ?? MessageSquareIcon
                    return (
                      <li
                        key={scope.id}
                        data-slot="landing-self-learn-scope"
                        data-scope={scope.id}
                        className="flex min-w-0 items-start gap-2 rounded-2xl border-2 border-dashed border-ld-ink/30 bg-white/80 p-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-ld-ink/25 bg-ld-card text-ld-ink"
                        >
                          <Icon className="size-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="min-w-0 font-hand text-xs leading-snug font-bold text-ld-ink wrap-break-word">
                            {scope.label}
                          </p>
                          <p className="mt-0.5 min-w-0 text-[11px] leading-snug text-ld-muted wrap-break-word">
                            {scope.hint}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
              <p className="relative font-hand text-sm leading-snug font-bold text-ld-muted">
                {s.note}
              </p>
            </article>
          </Reveal>

          <Reveal delay={0.08}>
            <div
              data-slot="landing-self-learn-stage"
              className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-[28px] border-2 border-ld-ink bg-[linear-gradient(180deg,#d9ccff_0%,#ffe9f1_58%,#fffdf8_100%)] p-3.5 shadow-[6px_6px_0_var(--ld-ink)] sm:p-6"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -left-10 size-32 rounded-full border-2 border-ld-ink/10 bg-white/40"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 bottom-10 size-28 rounded-full border-2 border-ld-ink/10 bg-ld-lemon/55"
              />
              <PixelSparkle tone="pink" className="ld-float absolute top-4 right-5 hidden size-5 sm:block" />
              <PixelFlower tone="sky" center="white" className="ld-float ld-float-slow absolute right-8 bottom-5 hidden size-6 md:block" />
              <SquiggleNote />

              <div className="relative flex min-w-0 flex-1 flex-col justify-center gap-3">
                <div role="group" aria-label={s.demo.aria} className="flex min-w-0 flex-col gap-3">
                  <p className="ms-auto max-w-[88%] min-w-0 rounded-2xl rounded-br-sm border-2 border-ld-ink bg-ld-ink px-3 py-2 text-[13px] leading-snug font-medium text-white shadow-[3px_3px_0_rgba(23,22,28,0.2)] wrap-break-word">
                    {s.demo.chatUser}
                  </p>

                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ld-ink bg-white"
                    >
                      <Mascot mood="smug" size="sm" decorative />
                    </span>
                    <div className="min-w-0 flex-1 rounded-2xl border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[3px_3px_0_var(--ld-ink)]">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <p className="min-w-0 font-hand text-xs font-bold text-ld-muted">
                          {s.demo.chatReplyTitle}
                        </p>
                        <span className="inline-flex shrink-0 items-center rounded-full border border-ld-line bg-ld-card px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-ld-muted uppercase">
                          {s.demo.chatTag}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-ld-ink/90">
                        {s.demo.chatReply}
                      </p>
                    </div>
                  </div>

                  <div
                    data-slot="landing-learn-probe"
                    data-state={picked ? 'saved' : 'asking'}
                    className="relative mt-1 rounded-[12px] border-2 border-ld-ink bg-ld-lemon p-3.5 text-ld-ink shadow-[5px_5px_0_var(--ld-ink)] sm:p-4"
                  >
                    <SparkBurst active={picked !== null} />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 left-6 h-3.5 w-12 max-w-[35%] -rotate-2 rounded-[2px] border border-ld-ink/25 bg-white/80"
                    />
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-white text-ld-ink"
                      >
                        <SparklesIcon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-hand text-[11px] leading-none font-bold text-ld-ink/65">
                          {s.demo.eyebrow}
                        </p>
                        <p className="mt-1.5 text-sm leading-snug font-semibold wrap-break-word [overflow-wrap:anywhere] sm:text-[15px]">
                          {s.demo.question}
                        </p>
                        <p className="mt-2 flex min-w-0 items-start gap-1.5 font-hand text-xs leading-snug font-bold text-ld-ink/75">
                          <FolderIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                          <span className="min-w-0 wrap-break-word">{s.demo.scopeNote}</span>
                        </p>
                      </div>
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      {picked ? (
                        <motion.div
                          key="saved"
                          data-slot="landing-learn-probe-saved"
                          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={
                            reduced
                              ? { duration: 0.15 }
                              : { type: 'spring', stiffness: 420, damping: 20 }
                          }
                          className="mt-3 flex min-w-0 flex-col gap-2 rounded-xl border-2 border-ld-ink bg-white p-3 shadow-[3px_3px_0_var(--ld-ink)]"
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            <span
                              aria-hidden="true"
                              className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-ld-ink/30 bg-ld-mint text-ld-ink"
                            >
                              <CheckIcon className="size-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="font-hand text-sm font-bold">{s.demo.savedLabel}</p>
                              <p className="mt-0.5 text-sm leading-snug text-ld-ink/90 wrap-break-word [overflow-wrap:anywhere]">
                                {picked.insight}
                              </p>
                              <p className="mt-1 inline-flex min-w-0 items-center gap-1.5 rounded-full border border-ld-line bg-ld-card px-2 py-0.5 font-hand text-[11px] font-bold text-ld-ink/75">
                                <FolderIcon aria-hidden="true" className="size-3 shrink-0" />
                                <span className="min-w-0 wrap-break-word">{s.demo.savedScope}</span>
                              </p>
                            </div>
                          </div>
                          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                            <p className="min-w-0 text-[11px] leading-snug text-ld-muted">
                              {s.demo.savedHint}
                            </p>
                            <button
                              type="button"
                              aria-label={s.demo.resetAria}
                              onClick={() => {
                                setPickedId(null)
                                haptic('tap')
                              }}
                              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 border-ld-ink bg-white px-3 font-hand text-xs font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none motion-reduce:transition-none"
                            >
                              <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                              {s.demo.reset}
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="asking"
                          data-slot="landing-learn-probe-options"
                          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: reduced ? 0.15 : 0.2 }}
                          className="mt-3 flex min-w-0 flex-col gap-2"
                        >
                          <div className="flex min-w-0 flex-wrap gap-2">
                            {s.demo.options.map((option) => (
                              <button
                                key={option.id}
                                type="button"
                                data-slot="landing-learn-probe-option"
                                data-option-id={option.id}
                                onClick={() => {
                                  setPickedId(option.id)
                                  haptic('tap')
                                }}
                                className="inline-flex max-w-full min-h-11 min-w-0 items-center justify-start rounded-lg border-2 border-ld-ink bg-white px-3 py-2 text-left font-hand text-sm leading-snug font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-ld-mint active:translate-y-0 active:shadow-none motion-reduce:transition-none"
                              >
                                <span className="min-w-0 wrap-break-word">{option.label}</span>
                              </button>
                            ))}
                          </div>
                          <p className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] font-medium tracking-wide text-ld-ink/55">
                            <span className="size-1.5 shrink-0 rounded-full bg-ld-ink/50" />
                            {s.demo.savedHint}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

function SquiggleNote() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 28"
      fill="none"
      className="pointer-events-none absolute top-6 left-[46%] hidden h-6 w-24 rotate-[-6deg] text-ld-ink/25 lg:block"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M4 18c8-10 15-10 22 0s14 9 21 0 14-10 21-1 14 9 21 0 14-9 23-1" />
    </svg>
  )
}
