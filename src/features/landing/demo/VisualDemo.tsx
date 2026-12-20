import { useState } from 'react'
import { CheckIcon, DownloadIcon, Maximize2Icon, PresentationIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { haptic } from '@/lib/motion'
import { useTilt } from '../landing-hooks'

const LAW_TONES = [
  'border-[#a0c8ff] bg-[#eef6ff]',
  'border-[#f2b7c9] bg-[#fff0f5]',
  'border-[#b7e1c3] bg-[#effbf3]',
] as const

function LawGlyph({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-8 shrink-0 text-ld-ink/60"
      focusable="false"
    >
      {index === 0 ? (
        <>
          <circle cx="11" cy="12" r="5" />
          <path d="M3 7h3M2 12h3M3 17h3M22 12h17" />
          <path d="m34 7 5 5-5 5" />
        </>
      ) : null}
      {index === 1 ? (
        <>
          <rect x="4" y="7" width="8" height="10" rx="1.5" />
          <path d="M18 12h20" />
          <path d="m32 7 6 5-6 5" />
          <path d="M4 20h8" />
        </>
      ) : null}
      {index === 2 ? (
        <>
          <path d="M5 8h13" />
          <path d="m13 3.5 5 4.5-5 4.5" />
          <path d="M43 16H30" />
          <path d="m35 11.5-5 4.5 5 4.5" />
          <circle cx="24" cy="12" r="1.8" fill="currentColor" stroke="none" />
        </>
      ) : null}
    </svg>
  )
}

export function VisualDemo() {
  const v = copy.landing.demo.visual
  const [activeLaw, setActiveLaw] = useState<number | null>(null)
  const { ref, onPointerMove, onPointerLeave } = useTilt<HTMLDivElement>(1.1)

  return (
    <div data-slot="landing-demo-visual" className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border-2 border-ld-ink bg-[#fffdf8] shadow-[4px_4px_0_var(--ld-ink)]">
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-ld-ink bg-white/85 px-2.5 py-2 sm:px-3.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-ld-ink bg-ld-lilac text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]"
          >
            <PresentationIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-hand text-[10px] leading-none font-bold tracking-wide text-[#c9435a] uppercase">
              {v.badge} · {v.styleBadge}
            </p>
            <p className="mt-0.5 truncate font-display text-sm leading-tight text-ld-ink sm:text-base">
              {v.title}
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1 rounded-full border border-ld-line bg-white px-2.5 py-1 font-hand text-[11px] font-bold text-ld-ink lg:inline-flex">
            <DownloadIcon aria-hidden="true" className="size-3.5" />
            {v.download}
          </span>
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink/15 bg-white text-ld-muted"
          >
            <Maximize2Icon className="size-3.5" />
          </span>
        </header>

        <div
          ref={ref}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          className="ld-tilt m-2.5 flex flex-1 flex-col overflow-hidden rounded-lg border-2 border-ld-ink/20 bg-gradient-to-br from-[#dff3ff] via-[#fffdf5] to-[#ffeeb0] shadow-[0_20px_42px_-28px_rgba(16,34,82,0.55)] sm:m-3.5"
        >
          <div className="flex items-center justify-between gap-2 border-b-2 border-ld-ink/15 bg-white/70 px-3.5 py-2">
            <span className="min-w-0 flex-1 truncate font-hand text-xs font-bold">
              {v.posterTitle}
            </span>
            <span className="hidden shrink-0 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase sm:inline">
              {v.pageLabel}
            </span>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5 sm:p-4">
            <p className="rounded-xl bg-ld-ink px-3 py-2.5 text-xs leading-snug font-semibold text-white sm:text-sm">
              {v.bigIdea}
            </p>
            <div className="grid gap-2 lg:grid-cols-3">
              {v.laws.map((law, index) => {
                const active = activeLaw === index
                return (
                  <button
                    key={law.title}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setActiveLaw((value) => (value === index ? null : index))
                      haptic('tap')
                    }}
                    className={cn(
                      'group relative min-w-0 rounded-xl border-2 p-2.5 text-left transition-[transform,border-color,box-shadow,background-color] duration-150',
                      LAW_TONES[index % LAW_TONES.length],
                      active
                        ? 'border-ld-ink shadow-[3px_3px_0_var(--ld-ink)] -translate-y-0.5'
                        : 'border-ld-ink/15 hover:-translate-y-0.5 hover:border-ld-ink/45 hover:shadow-[2px_2px_0_rgba(23,22,28,0.25)]',
                    )}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-bold tracking-wide text-ld-muted uppercase">
                          {law.label}
                        </p>
                        <p className="mt-0.5 font-sans text-sm leading-tight font-bold tracking-tight sm:text-base">
                          {law.title}
                        </p>
                      </div>
                      <LawGlyph index={index} />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-ld-ink/80 sm:text-xs">
                      {law.line}
                    </p>
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full border border-ld-ink bg-ld-lemon text-ld-ink shadow-[1px_1px_0_var(--ld-ink)]"
                      >
                        <CheckIcon className="size-3" strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
            <p className="flex flex-wrap items-start gap-2 rounded-xl border-2 border-dashed border-ld-ink/30 bg-white/85 px-3 py-2">
              <span className="shrink-0 rounded-full bg-ld-pink/80 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wide text-[#842030] uppercase">
                {v.trapLabel}
              </span>
              <span className="min-w-0 flex-1 font-hand text-xs leading-snug font-bold sm:text-sm">
                {v.trap}
              </span>
            </p>
          </div>
        </div>
      </div>

      <p className="hidden font-hand text-xs text-ld-muted sm:block">
        {v.selectHint} · {copy.landing.tools.tags.visualTag}
      </p>
    </div>
  )
}
