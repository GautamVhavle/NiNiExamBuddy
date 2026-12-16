import { useState } from 'react'
import { motion } from 'motion/react'
import { CheckIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { haptic, spring, useMotionPrefs } from '@/lib/motion'

const CHIT_TONES = [
  'border-[#e6cf8b] bg-[#fff7d6]',
  'border-[#b7d9f2] bg-[#e7f6ff]',
  'border-[#efc0d3] bg-[#ffe9f1]',
] as const

export function CheatSheetDemo() {
  const c = copy.landing.demo.cheatsheet
  const { reduced } = useMotionPrefs()
  const [revised, setRevised] = useState<Set<number>>(new Set())

  const toggle = (index: number) => {
    setRevised((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
    haptic('tap')
  }

  return (
    <div data-slot="landing-demo-cheatsheet" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
            {c.badge}
          </p>
          <h3 className="mt-0.5 font-sans text-lg leading-tight font-bold tracking-tight sm:text-xl">
            {c.title}
          </h3>
        </div>
        <motion.span
          key={revised.size}
          animate={reduced ? undefined : { scale: [1, 1.08, 1] }}
          transition={spring.bouncy}
          aria-live="polite"
          className="ld-stamp bg-ld-lemon"
        >
          {revised.size}/{c.sections.length} {c.revisedLabel}
        </motion.span>
      </div>

      <div className="ld-dotted flex flex-1 flex-col justify-center rounded-2xl border-2 border-ld-ink/15 bg-[#fffdf8] p-3 sm:p-4">
        <div className="grid gap-2.5 sm:grid-cols-3">
          {c.sections.map((section, index) => {
            const isRevised = revised.has(index)
            return (
              <article
                key={section.heading}
                data-slot="landing-demo-chit"
                data-revised={isRevised ? 'true' : 'false'}
                className={cn(
                  'relative flex min-w-0 flex-col rounded-xl border-2 p-2.5 transition-[transform,border-color,box-shadow,background-color] duration-200 sm:p-3',
                  CHIT_TONES[index % CHIT_TONES.length],
                  isRevised
                    ? 'border-ld-ink shadow-[3px_3px_0_var(--ld-ink)] -translate-y-0.5 -rotate-[0.5deg]'
                    : 'border-ld-ink/12 hover:-translate-y-0.5 hover:border-ld-ink/35',
                )}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <p className="min-w-0 font-hand text-sm leading-tight font-bold">
                    {section.heading}
                  </p>
                  <button
                    type="button"
                    aria-pressed={isRevised}
                    aria-label={`${section.heading}: ${isRevised ? c.unmarkAria : c.markAria}`}
                    onClick={() => toggle(index)}
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:size-7',
                      isRevised
                        ? 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[1.5px_1.5px_0_var(--ld-ink)]'
                        : 'border-ld-ink/25 bg-white/85 text-ld-muted hover:border-ld-ink/60 hover:text-ld-ink',
                    )}
                  >
                    {isRevised ? (
                      <CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={3} />
                    ) : (
                      <PlusIcon aria-hidden="true" className="size-3.5" strokeWidth={2.6} />
                    )}
                  </button>
                </div>
                <ul className="mt-2 flex min-w-0 flex-col gap-1.5">
                  {section.points.map((point) => (
                    <li
                      key={point}
                      className="flex min-w-0 items-start gap-1.5 text-[11px] leading-snug font-medium text-ld-ink/85 sm:text-xs"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ld-ink/55"
                      />
                      <span className="min-w-0 wrap-break-word">{point}</span>
                    </li>
                  ))}
                </ul>
                {isRevised ? (
                  <p className="mt-2 inline-flex items-center gap-1 self-start rounded-full bg-white/80 px-2 py-0.5 font-hand text-[10px] font-bold text-[#14603e]">
                    <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3} />
                    {c.markedLabel}
                  </p>
                ) : null}
              </article>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-ld-ink/25 bg-white px-3 py-2">
          <span className="rounded-full bg-ld-lemon px-2 py-0.5 font-hand text-[11px] font-bold">
            {c.mnemonicLabel}
          </span>
          <p className="min-w-0 flex-1 font-hand text-sm leading-snug font-bold">{c.hook}</p>
        </div>
      </div>

      <p className="mt-auto hidden font-hand text-xs text-ld-muted sm:block">
        {c.tapHint} · {copy.landing.tools.tags.cheatsheetTag}
      </p>
    </div>
  )
}
