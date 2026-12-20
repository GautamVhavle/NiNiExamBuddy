// Interactive product playground for the landing hero. Every tab is a small,
// self-contained demonstration of the real app's tools, built to mirror the
// actual app chrome and paper UI (sidebar, header, ruled sheets, stamps, exam
// centre, studio viewers and flip cards) with local state and copy only.
import { useEffect, useRef, useState } from 'react'
import type { ComponentType, KeyboardEvent, SVGProps } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowUpRightIcon,
  BrainIcon,
  Gamepad2Icon,
  KeyboardIcon,
  ListChecksIcon,
  MessageSquareIcon,
  NotebookPenIcon,
  PlusIcon,
  PresentationIcon,
  SparklesIcon,
  SquareStackIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { NiniCat } from '@/components/brand/NiniCat'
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
import { FlashcardsDemo } from './demo/FlashcardsDemo'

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
  {
    id: 'flashcards',
    label: copy.landing.hero.tabs.flashcards,
    hint: copy.landing.hero.tabHints.flashcards,
    Icon: SquareStackIcon,
    tile: 'bg-ld-peach text-ld-ink',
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
    case 'flashcards':
      return <FlashcardsDemo />
  }
}

export function HeroDemo() {
  const { reduced } = useMotionPrefs()
  const { activeTab, setActiveTab, pulse } = useLandingDemo()
  const [pulseOn, setPulseOn] = useState(false)
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([])
  const { ref: frameRef, onPointerMove, onPointerLeave } = useTilt<HTMLDivElement>(1.05)
  const h = copy.landing.hero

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
    <div data-slot="landing-demo" className="relative mx-auto w-full max-w-[1140px] text-left">
      <div
        ref={frameRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className={cn(
          'ld-tilt relative overflow-hidden rounded-[24px] border-2 border-ld-ink bg-[#fbfaf6] shadow-[0_32px_90px_-32px_rgba(8,28,64,0.62)] sm:rounded-[28px] sm:border-[3px]',
          pulseOn && 'ld-demo-pulse',
        )}
      >
        <div className="flex min-h-0 flex-col md:flex-row">
          <aside className="flex shrink-0 flex-col border-b-2 border-ld-ink/10 bg-[#f8f6f1] p-2.5 md:w-[228px] md:border-r-2 md:border-b-0 md:p-3">
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ld-ink bg-ld-lemon shadow-[2px_2px_0_var(--ld-ink)]">
                  <NiniCat mood="idle" track className="pointer-events-none" />
                </span>
                <span className="flex min-w-0 items-baseline gap-1">
                  <span className="font-display text-lg leading-none text-ld-ink">NiNi</span>
                  <span className="font-sans text-[15px] leading-none font-extrabold tracking-[-0.055em] text-ld-ink">
                    ExamBuddy
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ld-line bg-white px-2 py-1 font-mono text-[9px] font-semibold tracking-wide text-ld-muted uppercase md:hidden">
                <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-[#37b56a]" />
                {h.demoLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => selectTab('chat')}
              className="mb-2 hidden min-h-10 w-full items-center justify-center gap-1.5 rounded-full border-2 border-ld-ink bg-ld-blue px-3 text-sm font-bold text-white shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-[#2f4be0] active:translate-y-0 active:shadow-none md:inline-flex"
            >
              <PlusIcon aria-hidden="true" className="size-4" />
              {h.newChat}
            </button>

            <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
              <p className="font-mono text-[9px] font-semibold tracking-[0.14em] text-ld-muted uppercase">
                {h.workspaceLabel}
              </p>
              <p className="font-hand text-[11px] font-bold text-ld-muted md:hidden">
                {h.mobileHint}
              </p>
              <span
                aria-hidden="true"
                className="hidden size-1.5 shrink-0 rounded-full bg-[#37b56a] md:block"
              />
            </div>

            <div
              role="tablist"
              aria-label={h.tabsAria}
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
                      'group relative inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl border-2 px-2 py-1.5 text-left transition-[transform,background-color,border-color,box-shadow] duration-150 md:w-full md:py-2',
                      selected
                        ? 'border-ld-ink bg-white text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]'
                        : 'border-transparent text-ld-ink/75 hover:border-ld-ink/15 hover:bg-white/70 hover:text-ld-ink',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-ld-ink/80 transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105',
                        item.tile,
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
                          selected ? 'text-ld-muted' : 'text-ld-muted/80',
                        )}
                      >
                        {item.hint}
                      </span>
                    </span>
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="ml-auto hidden size-1.5 shrink-0 rounded-full bg-ld-blue md:block"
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
                  <p className="font-hand text-[11px] leading-none font-bold">{h.demoLabel}</p>
                  <p className="mt-1 font-mono text-[8px] leading-snug tracking-wide text-ld-muted uppercase">
                    {h.demoSidebarNote}
                  </p>
                </div>
              </div>
            </div>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#fffdf8]">
            <div className="flex items-center justify-between gap-2 border-b-2 border-ld-ink/10 bg-[#fbfaf6] px-3 py-2 sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="hidden size-2 shrink-0 rounded-full bg-[#37b56a] sm:block"
                />
                <p className="truncate font-sans text-sm leading-none font-semibold tracking-tight text-ld-ink sm:text-base">
                  {h.panelTitles[activeTab]}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="hidden items-center gap-1 rounded-full border border-ld-line bg-white px-2 py-1 font-hand text-[11px] font-bold text-ld-ink/75 lg:inline-flex">
                  <KeyboardIcon aria-hidden="true" className="size-3.5" />
                  {h.appHeader.shortcuts}
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-ld-line bg-white px-2 py-1 font-hand text-[11px] font-bold text-ld-ink/75 xl:inline-flex">
                  <ListChecksIcon aria-hidden="true" className="size-3.5" />
                  {h.appHeader.quiz}
                </span>
                <span
                  aria-label={h.appHeader.meterAria}
                  className="hidden items-center gap-1 rounded-full border border-ld-line bg-white px-2 py-1 font-mono text-[10px] font-bold text-ld-muted sm:inline-flex"
                >
                  <BrainIcon aria-hidden="true" className="size-3.5 text-[#e0559b]" />
                  {h.appHeader.meter}
                </span>
                <Link
                  to="/chat"
                  className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border-2 border-ld-ink bg-white px-2.5 py-1 text-[11px] font-bold text-ld-ink shadow-[1.5px_1.5px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-ld-lemon active:translate-y-0"
                >
                  {copy.landing.nav.openChatShort}
                  <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
                </Link>
              </div>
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
