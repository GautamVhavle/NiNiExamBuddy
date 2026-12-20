import { useState } from 'react'
import { motion } from 'motion/react'
import { CheckIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { haptic, spring, useMotionPrefs } from '@/lib/motion'

const SECTION_ACCENTS = ['bg-ld-lemon', 'bg-ld-pink', 'bg-ld-mint'] as const
const SECTION_HIGHLIGHTS = ['bg-ld-lemon/70', 'bg-ld-pink/60', 'bg-ld-mint/70'] as const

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
    <div data-slot="landing-demo-cheatsheet" className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-xl border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[4px_4px_0_var(--ld-ink)] sm:p-4">
        <header className="flex min-w-0 flex-col gap-2 border-b-2 border-dashed border-ld-line pb-3">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-hand text-[10px] font-bold tracking-wide text-[#c9435a] uppercase">
                {c.kicker} · {c.topic}
              </p>
              <h3 className="mt-0.5 min-w-0 font-display text-lg leading-tight text-ld-ink wrap-break-word sm:text-xl">
                {c.title}
              </h3>
            </div>
            <span className="inline-flex shrink-0 items-center rounded-full border-2 border-ld-ink bg-ld-lemon px-2.5 py-1 font-hand text-xs leading-none font-bold shadow-[2px_2px_0_var(--ld-ink)]">
              {c.badge}
            </span>
          </div>
          <p className="min-w-0 rounded-md border-l-4 border-[#ff8194] bg-ld-lemon/40 px-2.5 py-1.5 text-sm leading-snug font-medium text-ld-ink wrap-break-word">
            {c.hook}
          </p>
        </header>

        <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
          {c.sections.map((section, index) => {
            const isRevised = revised.has(index)
            return (
              <article
                key={section.heading}
                data-slot="landing-demo-chit"
                data-revised={isRevised ? 'true' : 'false'}
                className={cn(
                  'relative flex min-w-0 flex-col overflow-hidden rounded-lg border-2 border-ld-ink bg-white shadow-[3px_3px_0_var(--ld-ink)] transition-[transform,box-shadow] duration-200',
                  isRevised ? '-translate-y-0.5 -rotate-[0.4deg] shadow-[4px_4px_0_var(--ld-ink)]' : '',
                )}
              >
                <div aria-hidden="true" className={cn('h-1.5 w-full', SECTION_ACCENTS[index % SECTION_ACCENTS.length])} />
                <div className="flex min-w-0 flex-col gap-1.5 px-2.5 py-2">
                  <div className="flex min-w-0 items-start justify-between gap-1.5">
                    <h4 className="min-w-0 font-hand text-sm leading-tight font-bold text-ld-ink">
                      <span
                        className={cn(
                          'box-decoration-clone px-0.5',
                          SECTION_HIGHLIGHTS[index % SECTION_HIGHLIGHTS.length],
                        )}
                      >
                        {section.heading}
                      </span>
                    </h4>
                    <button
                      type="button"
                      aria-pressed={isRevised}
                      aria-label={`${section.heading}: ${isRevised ? c.unmarkAria : c.markAria}`}
                      onClick={() => toggle(index)}
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:size-7',
                        isRevised
                          ? 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[1.5px_1.5px_0_var(--ld-ink)]'
                          : 'border-ld-ink/25 bg-white text-ld-muted hover:border-ld-ink/60 hover:text-ld-ink',
                      )}
                    >
                      {isRevised ? (
                        <CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={3} />
                      ) : (
                        <PlusIcon aria-hidden="true" className="size-3.5" strokeWidth={2.6} />
                      )}
                    </button>
                  </div>
                  <ul className="flex min-w-0 flex-col gap-1">
                    {section.points.map((point) => (
                      <li
                        key={point}
                        className="flex min-w-0 items-start gap-1.5 text-[11px] leading-snug text-ld-ink/85 sm:text-xs"
                      >
                        <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-[#c9435a]" />
                        <span className="min-w-0 flex-1 wrap-break-word">{point}</span>
                      </li>
                    ))}
                  </ul>
                  {isRevised ? (
                    <p className="inline-flex items-center gap-1 self-start rounded-full bg-ld-mint/70 px-2 py-0.5 font-hand text-[10px] font-bold text-[#114d33]">
                      <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3} />
                      {c.markedLabel}
                    </p>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>

        <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
          <section className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-ld-ink bg-white p-2.5 shadow-[3px_3px_0_var(--ld-ink)]">
            <h4 className="font-hand text-sm font-bold text-ld-ink">
              <span className="box-decoration-clone bg-ld-pink/70 px-0.5">{c.formulasLabel}</span>
            </h4>
            <ul className="flex min-w-0 flex-col gap-1.5">
              {c.formulas.map((formula) => (
                <li
                  key={formula.name}
                  className="flex min-w-0 flex-col gap-0.5 rounded-md border border-ld-line bg-ld-card/60 px-2 py-1.5"
                >
                  <span className="font-hand text-xs font-bold text-[#c9435a]">{formula.name}</span>
                  <code className="min-w-0 overflow-x-auto font-mono text-xs font-bold text-ld-ink">
                    {formula.formula}
                  </code>
                </li>
              ))}
            </ul>
          </section>
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex min-w-0 flex-col gap-1 rounded-lg border-2 border-ld-ink bg-ld-lemon p-2.5 text-ld-ink shadow-[3px_3px_0_var(--ld-ink)] rotate-[0.4deg]">
              <h4 className="font-hand text-sm font-bold">🧠 {c.mnemonicLabel}</h4>
              <p className="min-w-0 text-xs leading-snug font-medium wrap-break-word">{c.hook}</p>
            </div>
            <div className="flex min-w-0 flex-col gap-1 rounded-lg border-2 border-[#c83a4e]/70 bg-[#fff5f6] p-2.5">
              <h4 className="font-hand text-sm font-bold text-[#c83a4e]">⚠️ {c.trapLabel}</h4>
              <p className="min-w-0 text-xs leading-snug text-[#842030] wrap-break-word">{c.trap}</p>
            </div>
          </div>
        </div>

        <section className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-dashed border-ld-ink/40 bg-white/60 p-2.5">
          <h4 className="font-hand text-sm font-bold text-ld-ink">⚡ {c.recallLabel}</h4>
          <ul className="grid min-w-0 gap-1.5 sm:grid-cols-2">
            {c.recall.map((item) => (
              <li
                key={item}
                className="flex min-w-0 items-start gap-2 rounded-md bg-ld-card px-2 py-1.5 text-xs leading-snug wrap-break-word"
              >
                <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-ld-blue" />
                <span className="min-w-0 flex-1">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="hidden font-hand text-xs text-ld-muted sm:block">
          {c.tapHint} · {copy.landing.tools.tags.cheatsheetTag}
        </p>
        <motion.span
          key={revised.size}
          animate={reduced ? undefined : { scale: [1, 1.08, 1] }}
          transition={spring.bouncy}
          aria-live="polite"
          className="ld-stamp ml-auto bg-ld-lemon"
        >
          {revised.size}/{c.sections.length} {c.revisedLabel}
        </motion.span>
      </div>
    </div>
  )
}
