import { useState } from 'react'
import type { CSSProperties } from 'react'
import { motion } from 'motion/react'
import {
  CheckIcon,
  DownloadIcon,
  Gamepad2Icon,
  HelpCircleIcon,
  WandSparklesIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { copy } from '@/copy'
import { haptic, spring, useMotionPrefs } from '@/lib/motion'
import { SparkBurst } from '../LandingFx'
import { demoPersona } from './shared'

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const

function FractionPizza({
  filled,
  label,
  tone,
}: {
  filled: number
  label: string
  tone: string
}) {
  const pct = (filled / 8) * 100
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="relative flex size-11 items-center justify-center rounded-full border-2 border-ld-ink shadow-[2px_2px_0_var(--ld-ink)] sm:size-12"
        style={{ background: `conic-gradient(${tone} 0% ${pct}%, #f3e7d3 ${pct}% 100%)` }}
      >
        <span
          className="absolute inset-0 rounded-full"
          style={
            {
              background:
                'repeating-conic-gradient(from 0deg, transparent 0deg 43deg, rgba(23,22,28,0.28) 43deg 45deg)',
            } as CSSProperties
          }
        />
        <span className="relative size-1.5 rounded-full bg-ld-ink/70" />
      </span>
      <span className="font-mono text-sm font-extrabold tracking-tight">{label}</span>
    </span>
  )
}

export function GameDemo() {
  const g = copy.landing.demo.game
  const player = g.player
  const jugaadu = demoPersona('jugaadu-senior')
  const [picked, setPicked] = useState<string | null>(null)
  const solved = picked === g.correctId
  const { reduced } = useMotionPrefs()

  return (
    <div data-slot="landing-demo-game" className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border-2 border-ld-ink bg-[#fffdf8] shadow-[4px_4px_0_var(--ld-ink)]">
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-ld-ink bg-white/85 px-2.5 py-2 sm:px-3.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-ld-ink bg-ld-sky text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]"
          >
            <Gamepad2Icon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="min-w-0">
              <p className="font-hand text-[10px] leading-none font-bold tracking-wide text-[#c9435a] uppercase">
                {player.kicker} · {jugaadu.name}
              </p>
              <p className="mt-0.5 truncate font-display text-sm leading-tight text-ld-ink sm:text-base">
                {g.title}
              </p>
            </div>
            <PersonaAvatar persona={jugaadu} size="sm" interactive className="ml-auto hidden shrink-0 lg:inline-flex" />
          </div>
          <span className="hidden shrink-0 rounded-full border-2 border-ld-ink bg-ld-lemon px-2.5 py-0.5 font-mono text-[10px] font-bold text-ld-ink lg:inline-flex">
            {player.style}
          </span>
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink/15 bg-white text-ld-muted"
          >
            <XIcon className="size-3.5" />
          </span>
        </header>

        <div className="relative flex flex-1 flex-col justify-center overflow-hidden bg-[linear-gradient(135deg,#fff4c7_0%,#ffffff_55%,#dff3ff_100%)] p-3.5 sm:p-5">
          <SparkBurst active={solved} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-7 -right-4 rotate-12 text-7xl opacity-20 select-none sm:text-8xl"
          >
            🍕
          </span>
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
              {g.coach} · {g.round}
            </p>
            <span className="rounded-lg border border-ld-ink/15 bg-white/75 px-2 py-1 font-mono text-[10px] font-bold text-ld-ink/80">
              {g.equation}
            </span>
          </div>

          <div
            role="img"
            aria-label={g.equation}
            className="relative mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2"
          >
            <FractionPizza filled={2} tone="#ffe27a" label="2/8" />
            <span aria-hidden="true" className="font-mono text-base font-bold text-ld-ink/55">
              +
            </span>
            <FractionPizza filled={3} tone="#ffb3ca" label="3/8" />
            <span aria-hidden="true" className="font-mono text-base font-bold text-ld-ink/55">
              =
            </span>
            <span className="flex size-11 items-center justify-center rounded-full border-2 border-dashed border-ld-ink/45 bg-white/80 font-mono text-base font-bold text-ld-ink/65">
              ?
            </span>
            <motion.span
              key={solved ? g.winScore : g.scoreLabel}
              animate={solved && !reduced ? { scale: [1, 1.18, 1], rotate: [0, 3, 0] } : { scale: 1 }}
              transition={spring.bouncy}
              className={cn(
                'ml-auto shrink-0 rounded-full border-2 px-3 py-1 font-mono text-[11px] font-bold',
                solved
                  ? 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]'
                  : 'border-ld-ink/25 bg-white text-ld-ink',
              )}
            >
              {solved ? g.winScore : g.scoreLabel}
            </motion.span>
          </div>

          <p className="relative mt-2.5 max-w-[92%] text-[15px] leading-snug font-bold tracking-tight sm:text-lg">
            {g.prompt}
          </p>

          <div role="group" aria-label={g.title} className="relative mt-3.5 grid grid-cols-2 gap-2">
            {g.options.map((option, index) => {
              const isCorrect = option.id === g.correctId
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
                    haptic(option.id === g.correctId ? 'success' : 'error')
                  }}
                  className={cn(
                    'flex min-h-12 min-w-0 items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm font-bold transition-[border-color,background-color,transform,box-shadow] duration-150',
                    'disabled:cursor-default',
                    !picked &&
                      'border-ld-ink/80 bg-white shadow-[3px_3px_0_var(--ld-ink)] hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
                    showCorrect &&
                      'border-[#1d7a50] bg-ld-mint text-[#114d33] shadow-[3px_3px_0_#1d7a50]',
                    wrongPick &&
                      'border-[#c83a4e] bg-ld-pink text-[#842030] shadow-[3px_3px_0_#c83a4e]',
                    picked &&
                      !showCorrect &&
                      !wrongPick &&
                      'border-ld-ink/10 bg-white/55 text-ld-muted opacity-65',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded border-2 border-ld-ink/25 bg-white/80 font-mono text-[10px] font-bold"
                  >
                    {showCorrect ? <CheckIcon className="size-3.5" strokeWidth={3} /> : OPTION_KEYS[index]}
                  </span>
                  <span className="min-w-0 wrap-break-word">{option.text}</span>
                </button>
              )
            })}
          </div>

          <p
            aria-live="polite"
            className={cn(
              'relative mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed sm:text-[13px]',
              !picked && 'border-dashed border-ld-ink/20 bg-white/70 text-ld-muted',
              picked && solved && 'border-[#1d7a50]/30 bg-[#effaf4] text-[#114d33]',
              picked && !solved && 'border-[#c83a4e]/30 bg-[#fff5f6] text-[#842030]',
            )}
          >
            {!picked ? g.hint : solved ? g.correct : g.wrong}
          </p>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-1.5 border-t-2 border-ld-ink/15 bg-white px-2.5 py-2 sm:px-3.5">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 font-hand text-[11px] font-bold text-ld-ink">
            <HelpCircleIcon aria-hidden="true" className="size-3.5" />
            {player.howTo}
          </span>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 font-hand text-[11px] font-bold text-ld-ink">
            <WandSparklesIcon aria-hidden="true" className="size-3.5" />
            {player.changes}
          </span>
          <span className="ml-auto inline-flex min-h-8 items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 font-hand text-[11px] font-bold text-ld-ink">
            <DownloadIcon aria-hidden="true" className="size-3.5" />
            {player.download}
          </span>
          <span className={cn('ld-stamp min-h-8 bg-ld-lemon', solved && 'ld-stamp-on')}>
            {solved ? g.streak : g.round}
          </span>
        </footer>
      </div>
      <p className="hidden font-hand text-xs text-ld-muted sm:block">{player.helpHint}</p>
    </div>
  )
}
