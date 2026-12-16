// Interactive product playground for the landing hero. Every tab is a small,
// self-contained demonstration of the real app's tools, built with original
// markup, local state and copy (no network calls, no product data touched).
import { useEffect, useRef, useState } from 'react'
import type { ComponentType, KeyboardEvent, SVGProps } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowUpRightIcon,
  Gamepad2Icon,
  MessageSquareIcon,
  NotebookPenIcon,
  PresentationIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { copy } from '@/copy'
import { haptic, presets, useMotionPrefs } from '@/lib/motion'
import { useLandingDemo, type DemoTab } from './demo-context'
import { useTilt } from './landing-hooks'
import { ChatDemo } from './demo/ChatDemo'
import { QuizDemo } from './demo/QuizDemo'
import { GameDemo } from './demo/GameDemo'
import { CheatSheetDemo } from './demo/CheatSheetDemo'
import { VisualDemo } from './demo/VisualDemo'

type TabConfig = {
  id: DemoTab
  label: string
  hint: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  tile: string
}

const TAB_CONFIG: readonly TabConfig[] = [
  {
    id: 'chat',
    label: copy.landing.hero.tabs.chat,
    hint: copy.landing.hero.tabHints.chat,
    Icon: MessageSquareIcon,
    tile: 'bg-ld-lemon text-ld-ink',
  },
  {
    id: 'quiz',
    label: copy.landing.hero.tabs.quiz,
    hint: copy.landing.hero.tabHints.quiz,
    Icon: SparklesIcon,
    tile: 'bg-ld-pink text-ld-ink',
  },
  {
    id: 'game',
    label: copy.landing.hero.tabs.game,
    hint: copy.landing.hero.tabHints.game,
    Icon: Gamepad2Icon,
    tile: 'bg-ld-sky text-ld-ink',
  },
  {
    id: 'cheatsheet',
    label: copy.landing.hero.tabs.cheatsheet,
    hint: copy.landing.hero.tabHints.cheatsheet,
    Icon: NotebookPenIcon,
    tile: 'bg-ld-mint text-ld-ink',
  },
  {
    id: 'visual',
    label: copy.landing.hero.tabs.visual,
    hint: copy.landing.hero.tabHints.visual,
    Icon: PresentationIcon,
    tile: 'bg-ld-lilac text-ld-ink',
  },
]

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
  const { activeTab, setActiveTab, pulse } = useLandingDemo()
  const [pulseOn, setPulseOn] = useState(false)
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([])
  const { ref: frameRef, onPointerMove, onPointerLeave } = useTilt<HTMLDivElement>(1.05)
  const activeItem = TAB_CONFIG.find((item) => item.id === activeTab) ?? TAB_CONFIG[0]

  useEffect(() => {
    if (pulse === 0) return
    const showTimer = window.setTimeout(() => setPulseOn(true), reduced ? 40 : 380)
    const hideTimer = window.setTimeout(() => setPulseOn(false), reduced ? 500 : 1500)
    return () => {
      window.clearTimeout(showTimer)
      window.clearTimeout(hideTimer)
    }
  }, [pulse, reduced])

  const selectTab = (tab: DemoTab) => {
    setActiveTab(tab)
    haptic('tap')
  }

  const focusTab = (index: number) => {
    const count = TAB_CONFIG.length
    const next = (index + count) % count
    const item = TAB_CONFIG[next]
    if (!item) return
    setActiveTab(item.id)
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
      className="relative mx-auto w-full max-w-[1140px] text-left"
    >
      <div
        ref={frameRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className={cn(
          'ld-tilt relative overflow-hidden rounded-[24px] border-2 border-ld-ink bg-[#fbfaf6] shadow-[0_32px_90px_-32px_rgba(8,28,64,0.62)] sm:rounded-[28px] sm:border-[3px]',
          pulseOn && 'ld-demo-pulse',
        )}
      >
        <div className="relative flex items-center justify-between gap-2 border-b-2 border-ld-ink/10 bg-[#f8f6f1] px-3 py-2.5 sm:px-4">
          <div aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
            <span className="size-3 rounded-full border border-[#c43d4e]/50 bg-[#ff6875]" />
            <span className="size-3 rounded-full border border-[#b88616]/50 bg-[#ffcc4d]" />
            <span className="size-3 rounded-full border border-[#1f8c55]/50 bg-[#4ecb7d]" />
          </div>
          <div className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5">
            <p className="truncate font-hand text-sm font-bold sm:text-base">
              {copy.landing.hero.windowTitle}
            </p>
            <span
              aria-hidden="true"
              className="size-1.5 animate-pulse rounded-full bg-[#37b56a]"
            />
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 py-1 font-hand text-[11px] font-bold text-ld-muted sm:inline-flex">
            <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-ld-blue" />
            {copy.landing.hero.demoHint}
          </span>
        </div>

        <div className="flex min-h-0 flex-col md:flex-row">
          <aside className="flex shrink-0 flex-col border-b-2 border-ld-ink/10 bg-[#f8f6f1] p-2.5 md:w-[232px] md:border-r-2 md:border-b-0 md:p-3">
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <p className="hidden font-mono text-[9px] font-semibold tracking-[0.14em] text-ld-muted uppercase md:block">
                {copy.landing.hero.workspaceLabel}
              </p>
              <p className="font-hand text-[11px] font-bold text-ld-muted md:hidden">
                {copy.landing.hero.mobileHint}
              </p>
              <span
                aria-hidden="true"
                className="hidden size-1.5 shrink-0 rounded-full bg-[#37b56a] md:block"
              />
            </div>

            <div
              role="tablist"
              aria-label={copy.landing.hero.tabsAria}
              className="ld-scrollbar-none flex gap-1.5 overflow-x-auto pb-0.5 md:flex-col md:gap-1 md:overflow-visible md:pb-0"
            >
              {TAB_CONFIG.map((item, index) => {
                const selected = activeTab === item.id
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
                    onClick={() => selectTab(item.id)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                    className={cn(
                      'group relative inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-2xl border-2 px-2.5 py-1.5 text-left transition-all duration-200 md:w-full md:py-2',
                      selected
                        ? 'border-ld-ink bg-ld-ink text-white shadow-[3px_3px_0_var(--ld-ink)]'
                        : 'border-transparent text-ld-ink/75 hover:border-ld-ink/15 hover:bg-white hover:text-ld-ink',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-xl border-2 border-ld-ink/80 transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105',
                        item.tile,
                        selected && 'shadow-[1.5px_1.5px_0_rgba(255,255,255,0.35)]',
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] leading-none font-bold whitespace-nowrap">
                        {item.label}
                      </span>
                      <span
                        className={cn(
                          'mt-1 hidden font-mono text-[9px] leading-none font-medium tracking-wide uppercase md:block',
                          selected ? 'text-white/55' : 'text-ld-muted',
                        )}
                      >
                        {item.hint}
                      </span>
                    </span>
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="ml-auto hidden size-1.5 shrink-0 rounded-full bg-ld-lemon md:block"
                      />
                    ) : null}
                  </button>
                )
              })}
            </div>

            <div className="mt-auto hidden flex-col gap-2 rounded-2xl border border-dashed border-ld-line bg-white/75 p-2.5 md:flex">
              <div className="flex items-center gap-2">
                <Mascot size="sm" mood="peek" decorative />
                <div className="min-w-0">
                  <p className="font-hand text-[11px] leading-none font-bold">
                    {copy.landing.hero.demoLabel}
                  </p>
                  <p className="mt-1 font-mono text-[8px] leading-snug tracking-wide text-ld-muted uppercase">
                    {copy.landing.hero.demoSidebarNote}
                  </p>
                </div>
              </div>
            </div>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#fffdf8]">
            <div className="flex items-center justify-between gap-2 border-b border-dashed border-ld-line px-3 py-2 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <SparklesIcon aria-hidden="true" className="size-3.5 shrink-0 text-ld-blue" />
                <p className="truncate font-mono text-[10px] font-semibold tracking-[0.1em] text-ld-muted uppercase">
                  {copy.landing.hero.demoPanelLabel} / {activeItem.label}
                </p>
              </div>
              <Link
                to="/chat"
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-ld-line bg-white px-2.5 py-1 text-[11px] font-bold text-ld-ink transition-colors hover:border-ld-ink/30 hover:bg-ld-lemon"
              >
                {copy.landing.nav.openChatShort}
                <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
              </Link>
            </div>

            <div className="min-h-0 flex-1 p-3 sm:p-5 md:min-h-[560px] md:p-6">
              <motion.div
                key={activeTab}
                role="tabpanel"
                id="landing-demo-panel"
                aria-labelledby={`demo-tab-${activeTab}`}
                variants={presets.fadeSwap}
                initial={reduced ? false : 'initial'}
                animate="animate"
                className="flex h-full min-h-0 flex-col"
              >
                {renderPanel(activeTab)}
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
