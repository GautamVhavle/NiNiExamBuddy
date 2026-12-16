// Interactive product playground for the landing hero. Every tab is a small,
// self-contained demonstration of the real app's tools, built with original
// markup and copy (no network calls, no product data touched).
import { useRef, useState } from 'react'
import type { ComponentType, KeyboardEvent, SVGProps } from 'react'
import { motion } from 'motion/react'
import {
  Gamepad2Icon,
  MessageSquareIcon,
  NotebookPenIcon,
  PresentationIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { copy } from '@/copy'
import { presets, spring, useMotionPrefs } from '@/lib/motion'

type DemoTab = 'chat' | 'quiz' | 'game' | 'cheatsheet' | 'visual'

type TabConfig = {
  id: DemoTab
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
}

const TAB_CONFIG: readonly TabConfig[] = [
  { id: 'chat', label: copy.landing.hero.tabs.chat, Icon: MessageSquareIcon },
  { id: 'quiz', label: copy.landing.hero.tabs.quiz, Icon: SparklesIcon },
  { id: 'game', label: copy.landing.hero.tabs.game, Icon: Gamepad2Icon },
  {
    id: 'cheatsheet',
    label: copy.landing.hero.tabs.cheatsheet,
    Icon: NotebookPenIcon,
  },
  { id: 'visual', label: copy.landing.hero.tabs.visual, Icon: PresentationIcon },
]

const STAMP_TONES = [
  'bg-ld-mint',
  'bg-ld-sky',
  'bg-ld-pink',
] as const

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const

function ChatDemo() {
  const d = copy.landing.demo.chat
  return (
    <div data-slot="landing-demo-chat" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-2.5 border-b border-dashed border-ld-line pb-2.5">
        <Mascot size="default" mood="default" decorative />
        <div className="min-w-0">
          <p className="font-hand text-base leading-none font-bold">{d.coach}</p>
          <p className="mt-1 truncate font-mono text-[10px] tracking-wide text-ld-muted uppercase">
            {d.coachStatus}
          </p>
        </div>
        <span className="ml-auto hidden shrink-0 rounded-full border border-ld-line bg-white px-2.5 py-1 font-hand text-xs font-bold sm:inline-flex">
          {copy.landing.hero.tabs.chat}
        </span>
      </div>

      <div className="flex justify-end">
        <p className="ld-sticky max-w-[88%] px-3 py-2 text-[13px] leading-snug font-semibold sm:max-w-[76%] sm:text-sm">
          {d.userMessage}
        </p>
      </div>

      <div className="ld-ruled relative min-w-0 rounded-2xl border border-ld-line px-3.5 py-3 pl-7 sm:px-5 sm:pl-9">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-4 w-px bg-[#ff8194] sm:left-5"
        />
        <p className="font-hand text-[11px] font-bold tracking-[0.08em] text-[#c9435a] uppercase">
          {d.replyKicker}
        </p>
        <h3 className="mt-0.5 font-sans text-base leading-tight font-bold tracking-tight sm:text-lg">
          {d.replyTitle}
        </h3>
        <p className="mt-2 text-[13px] leading-relaxed sm:text-sm">{d.replyLines[0]}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed sm:text-sm">{d.replyLines[1]}</p>
        <div className="mt-2.5 inline-flex items-center gap-2 rounded-md border-2 border-ld-ink bg-ld-lemon px-2.5 py-1 font-mono text-xs font-bold shadow-[2px_2px_0_var(--ld-ink)] sm:text-sm">
          {d.formula}
        </div>
        <p className="mt-2.5 text-[13px] leading-relaxed sm:text-sm">
          <span className="font-hand font-bold">{d.hookLabel}:</span> {d.hook}
        </p>
        <p className="mt-2 rounded-xl border border-dashed border-ld-line bg-white/75 px-2.5 py-2 text-xs leading-relaxed sm:text-[13px]">
          <span className="font-hand font-bold">{d.checkLabel}:</span> {d.check}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {d.stamps.map((stamp, index) => (
          <span
            key={stamp}
            className={cn('ld-stamp', STAMP_TONES[index % STAMP_TONES.length])}
          >
            {stamp}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center gap-2 rounded-2xl border-2 border-ld-ink/15 bg-white px-3 py-2">
        <p className="min-w-0 flex-1 truncate text-[13px] text-ld-muted">{d.input}</p>
        <span className="hidden shrink-0 font-hand text-[11px] font-bold text-ld-muted sm:inline">
          {d.attach}
        </span>
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ld-blue font-sans text-sm font-bold text-white"
        >
          ↑
        </span>
      </div>
    </div>
  )
}

function QuizDemo() {
  const q = copy.landing.demo.quiz
  const [picked, setPicked] = useState<string | null>(null)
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
        <span className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
          {q.meta}
        </span>
      </div>

      <div className="rounded-2xl border-2 border-ld-ink/15 bg-white p-3.5 shadow-[0_18px_38px_-26px_rgba(16,34,82,0.5)] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-hand text-xs font-bold text-ld-muted">
            {copy.landing.hero.tabs.quiz}
          </p>
          <motion.span
            key={solved ? 'solved' : 'idle'}
            animate={solved && !reduced ? { scale: [1, 1.15, 1], rotate: [0, -4, 0] } : { scale: 1 }}
            transition={spring.bouncy}
            className={cn(
              'rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold',
              solved
                ? 'border-[#28845a]/40 bg-[#dcf6e7] text-[#14603e]'
                : 'border-ld-line bg-ld-card text-ld-muted',
            )}
          >
            {q.score}
          </motion.span>
        </div>
        <p className="mt-2 text-[15px] leading-snug font-bold tracking-tight sm:text-lg">
          {q.question}
        </p>

        <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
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
                onClick={() => setPicked(option.id)}
                aria-pressed={isPicked}
                className={cn(
                  'flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition-[border-color,background-color,transform,opacity] duration-150',
                  'focus-visible:outline-none disabled:cursor-default',
                  !picked &&
                    'border-ld-ink/12 bg-white hover:-translate-y-0.5 hover:border-ld-ink/40',
                  showCorrect && 'border-[#2b8b5e] bg-[#dff5e8] text-[#145737]',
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
          {!picked ? q.hint : solved ? q.correct : q.wrong}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2">
        <p className="font-hand text-xs text-ld-muted">{q.note}</p>
        <span className="hidden rounded-full border border-ld-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ld-muted sm:inline-flex">
          {q.report}
        </span>
      </div>
    </div>
  )
}

function GameDemo() {
  const g = copy.landing.demo.game
  const [picked, setPicked] = useState<string | null>(null)
  const solved = picked === g.correctId
  const { reduced } = useMotionPrefs()

  return (
    <div data-slot="landing-demo-game" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Mascot size="sm" mood="default" decorative />
          <div className="min-w-0">
            <p className="truncate font-hand text-sm leading-none font-bold">{g.title}</p>
            <p className="mt-1 font-mono text-[10px] tracking-wide text-ld-muted uppercase">
              {g.round}
            </p>
          </div>
        </div>
        <motion.span
          key={solved ? g.winScore : g.scoreLabel}
          animate={solved && !reduced ? { scale: [1, 1.18, 1], rotate: [0, 3, 0] } : { scale: 1 }}
          transition={spring.bouncy}
          className={cn(
            'shrink-0 rounded-full border-2 px-3 py-1 font-mono text-[11px] font-bold',
            solved
              ? 'border-ld-ink bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]'
              : 'border-ld-ink/25 bg-white text-ld-ink',
          )}
        >
          {solved ? g.winScore : g.scoreLabel}
        </motion.span>
      </div>

      <div className="relative overflow-hidden rounded-2xl border-2 border-ld-ink/15 bg-gradient-to-br from-[#fff4c7] via-white to-[#dff3ff] p-3.5 sm:p-5">
        <span
          aria-hidden="true"
          className="absolute -top-5 -right-3 rotate-12 text-6xl opacity-90 select-none sm:text-7xl"
        >
          🍕
        </span>
        <p className="relative font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
          {g.coach} · {copy.landing.hero.tabs.game}
        </p>
        <p className="relative mt-1 max-w-[86%] pr-8 text-[15px] leading-snug font-bold tracking-tight sm:text-lg">
          {g.prompt}
        </p>

        <div className="relative mt-4 grid grid-cols-2 gap-2">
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
                onClick={() => setPicked(option.id)}
                aria-pressed={isPicked}
                className={cn(
                  'flex min-h-12 min-w-0 items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-bold transition-[border-color,background-color,transform] duration-150',
                  'focus-visible:outline-none disabled:cursor-default',
                  !picked &&
                    'border-ld-ink/20 bg-white shadow-[2px_2px_0_var(--ld-ink)] hover:-translate-y-0.5',
                  showCorrect &&
                    'border-[#1d7a50] bg-[#c9f1dc] text-[#114d33] shadow-[2px_2px_0_#1d7a50]',
                  wrongPick &&
                    'border-[#c83a4e] bg-[#ffe0e4] text-[#842030] shadow-[2px_2px_0_#c83a4e]',
                  picked &&
                    !showCorrect &&
                    !wrongPick &&
                    'border-ld-ink/10 bg-white/55 text-ld-muted opacity-65',
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex size-5 shrink-0 items-center justify-center rounded border border-ld-ink/25 bg-white/80 font-mono text-[10px] font-bold"
                >
                  {OPTION_KEYS[index]}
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

      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        <span className="ld-stamp bg-white">{g.streak}</span>
        <span className="ld-stamp bg-ld-lemon">
          {copy.landing.tools.tags.firstTry}
        </span>
        <span className="ml-auto hidden font-hand text-xs text-ld-muted sm:inline">
          {copy.landing.tools.tags.streak}
        </span>
      </div>
    </div>
  )
}

function CheatSheetDemo() {
  const c = copy.landing.demo.cheatsheet
  const tones = ['bg-[#fff7d6]', 'bg-[#e7f6ff]', 'bg-[#ffe9f1]'] as const
  return (
    <div data-slot="landing-demo-cheatsheet" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
            {c.badge}
          </p>
          <h3 className="mt-0.5 font-sans text-lg leading-tight font-bold tracking-tight sm:text-xl">
            {c.title}
          </h3>
        </div>
        <span className="ld-stamp bg-ld-lemon">4/5 chits</span>
      </div>

      <div className="rounded-2xl border-2 border-ld-ink/15 bg-[#fffdf8] p-3 sm:p-4">
        <div className="grid gap-2.5 sm:grid-cols-3">
          {c.sections.map((section, index) => (
            <div
              key={section.heading}
              className={cn(
                'min-w-0 rounded-xl border border-ld-ink/15 p-2.5 sm:p-3',
                tones[index % tones.length],
              )}
            >
              <p className="font-hand text-sm leading-tight font-bold">
                {section.heading}
              </p>
              <ul className="mt-2 flex min-w-0 flex-col gap-1.5">
                {section.points.map((point) => (
                  <li
                    key={point}
                    className="flex min-w-0 items-start gap-1.5 text-[11px] leading-snug font-medium text-ld-ink/85 sm:text-xs"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ld-ink/50"
                    />
                    <span className="min-w-0 wrap-break-word">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-3 rounded-xl border-2 border-dashed border-ld-ink/25 bg-white px-3 py-2 font-hand text-sm font-bold">
          {c.hook}
        </p>
      </div>

      <p className="mt-auto hidden font-hand text-xs text-ld-muted sm:block">
        {c.badge} · {copy.landing.tools.tags.cheatsheetTag} · {copy.landing.hero.demoHint}
      </p>
    </div>
  )
}

function VisualDemo() {
  const v = copy.landing.demo.visual
  return (
    <div data-slot="landing-demo-visual" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
            {v.badge}
          </p>
          <h3 className="mt-0.5 font-sans text-lg leading-tight font-bold tracking-tight sm:text-xl">
            {v.title}
          </h3>
        </div>
        <span className="ld-stamp bg-ld-lilac">16:9</span>
      </div>

      <div className="overflow-hidden rounded-2xl border-2 border-ld-ink bg-gradient-to-br from-[#dff3ff] via-[#fffdf5] to-[#ffeeb0] shadow-[0_20px_42px_-28px_rgba(16,34,82,0.55)]">
        <div className="flex items-center justify-between gap-2 border-b-2 border-ld-ink/15 bg-white/70 px-3.5 py-2">
          <span className="font-hand text-xs font-bold">{v.title}</span>
          <span className="font-mono text-[10px] font-semibold text-ld-muted uppercase">
            One page · Bas itna
          </span>
        </div>
        <div className="p-3.5 sm:p-4">
          <p className="rounded-xl bg-ld-ink px-3 py-2 text-xs leading-snug font-semibold text-white sm:text-sm">
            {v.bigIdea}
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
            {v.laws.map((law, index) => {
              const tones = [
                'border-[#a0c8ff] bg-[#eef6ff]',
                'border-[#f2b7c9] bg-[#fff0f5]',
                'border-[#b7e1c3] bg-[#effbf3]',
              ] as const
              return (
                <div
                  key={law.title}
                  className={cn(
                    'min-w-0 rounded-xl border-2 p-2.5',
                    tones[index % tones.length],
                  )}
                >
                  <p className="font-mono text-[10px] font-bold tracking-wide text-ld-muted uppercase">
                    {law.label}
                  </p>
                  <p className="mt-0.5 font-sans text-sm leading-tight font-bold tracking-tight sm:text-base">
                    {law.title}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-ld-ink/80 sm:text-xs">
                    {law.line}
                  </p>
                </div>
              )
            })}
          </div>
          <p className="mt-2.5 rounded-xl border-2 border-dashed border-ld-ink/30 bg-white/85 px-3 py-2 font-hand text-xs font-bold sm:text-sm">
            {v.trap}
          </p>
        </div>
      </div>

      <p className="mt-auto hidden font-hand text-xs text-ld-muted sm:block">
        {copy.landing.tools.tags.visualTag} · {copy.landing.hero.demoHint}
      </p>
    </div>
  )
}

function renderPanel(tab: DemoTab) {
  switch (tab) {
    case 'chat':
      return <ChatDemo />
    case 'quiz':
      return <QuizDemo />
    case 'game':
      return <GameDemo />
    case 'cheatsheet':
      return <CheatSheetDemo />
    case 'visual':
      return <VisualDemo />
  }
}

export function HeroDemo() {
  const { reduced } = useMotionPrefs()
  const [active, setActive] = useState<DemoTab>('chat')
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([])

  const focusTab = (index: number) => {
    const count = TAB_CONFIG.length
    const next = (index + count) % count
    const item = TAB_CONFIG[next]
    if (!item) return
    setActive(item.id)
    tabsRef.current[next]?.focus()
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault()
      focusTab(index + 1)
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault()
      focusTab(index - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusTab(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusTab(TAB_CONFIG.length - 1)
    }
  }

  return (
    <div
      data-slot="landing-demo"
      className="relative mx-auto w-full max-w-[1110px] text-left"
    >
      <div className="relative overflow-hidden rounded-[24px] border-2 border-ld-ink bg-[#fbfaf6] shadow-[0_32px_90px_-32px_rgba(8,28,64,0.62)] sm:rounded-[28px] sm:border-[3px]">
        {/* window chrome */}
        <div className="flex items-center gap-2 border-b-2 border-ld-ink/10 bg-[#f8f6f1] px-3 py-2.5 sm:px-4">
          <div aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
            <span className="size-3 rounded-full border border-[#c43d4e]/50 bg-[#ff6875]" />
            <span className="size-3 rounded-full border border-[#b88616]/50 bg-[#ffcc4d]" />
            <span className="size-3 rounded-full border border-[#1f8c55]/50 bg-[#4ecb7d]" />
          </div>
          <p className="min-w-0 flex-1 truncate text-center font-hand text-sm font-bold sm:text-base">
            {copy.landing.hero.windowTitle}
          </p>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 py-1 font-hand text-[11px] font-bold text-ld-muted sm:inline-flex">
            <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-ld-blue" />
            {copy.landing.hero.demoHint}
          </span>
        </div>

        <div className="flex min-h-0 flex-col md:flex-row">
          <div
            role="tablist"
            aria-label={copy.landing.hero.tabsAria}
            className="ld-scrollbar-none flex shrink-0 gap-1.5 overflow-x-auto border-b-2 border-ld-ink/10 bg-[#f8f6f1] p-2.5 md:w-[208px] md:flex-col md:overflow-visible md:border-r-2 md:border-b-0 md:p-3"
          >
            {TAB_CONFIG.map((item, index) => {
              const selected = active === item.id
              const Icon = item.Icon
              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    tabsRef.current[index] = node
                  }}
                  type="button"
                  role="tab"
                  id={`demo-tab-${item.id}`}
                  aria-selected={selected}
                  aria-controls="landing-demo-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(item.id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none',
                    'md:w-full md:whitespace-normal',
                    selected
                      ? 'bg-ld-ink text-white shadow-[0_10px_22px_-14px_rgba(0,0,0,0.7)]'
                      : 'text-ld-muted hover:bg-white hover:text-ld-ink',
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      'size-4 shrink-0',
                      selected ? 'text-ld-lemon' : 'text-ld-muted',
                    )}
                  />
                  <span className="min-w-0">{item.label}</span>
                </button>
              )
            })}
            <div className="mt-auto hidden items-center gap-2 rounded-2xl border border-dashed border-ld-line bg-white/70 p-2.5 md:flex">
              <Mascot size="sm" mood="peek" decorative />
              <p className="min-w-0 font-hand text-[11px] leading-snug font-bold text-ld-muted">
                {copy.landing.hero.demoLabel} · real app mein sab kuch live
              </p>
            </div>
          </div>

          <div className="min-h-0 min-w-0 flex-1 bg-[#fffdf8] p-3 sm:p-5 md:min-h-[520px] md:p-6">
            <motion.div
              key={active}
              role="tabpanel"
              id="landing-demo-panel"
              aria-labelledby={`demo-tab-${active}`}
              variants={presets.fadeSwap}
              initial={reduced ? false : 'initial'}
              animate="animate"
              className="flex h-full min-h-0 flex-col"
            >
              {renderPanel(active)}
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  )
}
