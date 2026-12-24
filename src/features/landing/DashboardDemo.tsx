// Hero dashboard demo: a faithful, fully interactive miniature of the real
// NiNiExamBuddy app shell (sidebar, folders, sessions, chat, voice, tools)
// rendered with the app's own theme tokens and a local-only theme switcher.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowUpRightIcon,
  BrainIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Gamepad2Icon,
  KeyboardIcon,
  LayersIcon,
  LibraryIcon,
  ListChecksIcon,
  MenuIcon,
  NotebookPenIcon,
  PaletteIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  PresentationIcon,
  SearchIcon,
  SquareStackIcon,
  TrendingUpIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { ThemeId } from '@shared/types'
import { isDarkTheme, THEMES } from '@/app/theme'
import { copy } from '@/copy'
import { NiniCat } from '@/components/brand/NiniCat'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Kbd } from '@/components/ui/kbd'
import { useVoicePlayer } from '@/features/voice/player'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { notebookAccent, notebookTint } from '@/lib/notebook-style'
import { useLandingDemo, type DemoTab } from './demo-context'
import { DashboardChat, type DemoStreamingReply } from './demo/DashboardChat'
import { DashboardStash } from './demo/DashboardStash'
import { QuizDemo } from './demo/QuizDemo'
import { GameDemo } from './demo/GameDemo'
import { CheatSheetDemo } from './demo/CheatSheetDemo'
import { VisualDemo } from './demo/VisualDemo'
import { FlashcardsDemo } from './demo/FlashcardsDemo'
import {
  DEMO_FOLDERS,
  DEMO_THREAD_META,
  DEMO_THREAD_ORDER,
  demoNowLabel,
  demoPersonaById,
  folderAccentIndex,
  initialDemoMessagesMap,
  makeDraftTitle,
  pickDemoReply,
  threadTitle,
} from './demo/dashboard-data'
import type {
  DemoFolderId,
  DemoMessage,
  DemoThreadId,
  DemoTopicId,
} from './demo/dashboard-data'

const THEME_ORDER: readonly ThemeId[] = [
  'rough-copy',
  'raat-2-baje',
  'chalk-duster',
  'bubblegum',
  'mango-lassi',
  'diwali-dhamaka',
]

type DemoThread = {
  id: string
  demoId?: DemoThreadId
  title: string
  folderId: DemoFolderId | null
  personaId: string
  topic: DemoTopicId | null
  pinned: boolean
  time: string
  suggestions: readonly string[]
  messages: DemoMessage[]
}

type StreamingState = DemoStreamingReply & {
  threadId: string
}

function buildInitialThreads(): DemoThread[] {
  const messages = initialDemoMessagesMap()
  return DEMO_THREAD_ORDER.map((id) => {
    const meta = DEMO_THREAD_META[id]
    return {
      id,
      demoId: id,
      title: threadTitle(id),
      folderId: meta.folderId,
      personaId: meta.personaId,
      topic: meta.topic,
      pinned: meta.pinned === true,
      time: copy.landing.dashboard.threads[id].time,
      suggestions: copy.landing.dashboard.threads[id].suggestions,
      messages: messages[id],
    }
  })
}

function ThreadRow({
  thread,
  active,
  accent,
  onSelect,
}: {
  thread: DemoThread
  active: boolean
  accent: string
  onSelect: (id: string) => void
}) {
  return (
    <button
      type="button"
      data-slot="demo-thread-row"
      data-thread-id={thread.id}
      data-active={active ? 'true' : undefined}
      aria-current={active ? 'page' : undefined}
      onClick={() => onSelect(thread.id)}
      style={{ '--row-accent': accent } as CSSProperties}
      className="sidebar-thread-row sidebar-row flex w-full min-w-0 items-center gap-2 rounded-xl px-2.5 text-left text-sm text-sidebar-foreground"
    >
      <span
        aria-hidden="true"
        data-slot="thread-marker"
        className="flex size-4 shrink-0 items-center justify-center"
      >
        {thread.pinned ? (
          <PinIcon className="size-3.5 shrink-0 text-margin" />
        ) : (
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: accent }}
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span data-slot="thread-title" className="min-w-0 max-w-full flex-1 truncate">
          {thread.title}
        </span>
        <span
          data-slot="thread-time"
          className="hidden shrink-0 font-hand text-[10px] leading-none font-bold whitespace-nowrap text-sidebar-foreground/70 sm:inline"
        >
          {thread.time}
        </span>
      </span>
    </button>
  )
}

function renderTool(tab: DemoTab) {
  switch (tab) {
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
    default:
      return null
  }
}

export function DashboardDemo() {
  const d = copy.landing.dashboard
  const { reduced } = useMotionPrefs()
  const {
    activeTab,
    setActiveTab,
    pulse,
    demoTheme,
    setDemoTheme,
    themePulse,
  } = useLandingDemo()

  const [threads, setThreads] = useState<DemoThread[]>(() => buildInitialThreads())
  const [activeThreadId, setActiveThreadId] = useState<string | null>('newton')
  const [personaSelection, setPersonaSelection] = useState<string | null>(null)
  const [streaming, setStreaming] = useState<StreamingState | null>(null)
  const streamRef = useRef<StreamingState | null>(null)
  const streamTimerRef = useRef<number | null>(null)

  const [stashOpen, setStashOpen] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [studioOpen, setStudioOpen] = useState(false)
  const [expandedFolders, setExpandedFolders] = useState<Record<DemoFolderId, boolean>>({
    physics: true,
    maths: false,
    exam: false,
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [pulseOn, setPulseOn] = useState(false)
  const [themeFlash, setThemeFlash] = useState(false)

  const activeThread = activeThreadId
    ? threads.find((thread) => thread.id === activeThreadId) ?? null
    : null
  const activePersonaId = personaSelection ?? activeThread?.personaId ?? 'nini'
  const activePersona = demoPersonaById(activePersonaId)
  const activeStreaming = activeThread && streaming?.threadId === activeThread.id
    ? streaming
    : null

  const setStreamingState = (next: StreamingState | null) => {
    streamRef.current = next
    setStreaming(next)
  }

  const clearStreamTimer = () => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current)
      streamTimerRef.current = null
    }
  }

  const appendAssistantMessage = (threadId: string, message: DemoMessage) => {
    setThreads((previous) =>
      previous.map((thread) =>
        thread.id === threadId
          ? { ...thread, time: d.justNow, messages: [...thread.messages, message] }
          : thread,
      ),
    )
  }

  const completeStreaming = (complete: boolean) => {
    clearStreamTimer()
    const current = streamRef.current
    if (!current) return
    const trimmed = current.shown.trim()
    if (trimmed) {
      appendAssistantMessage(current.threadId, {
        id: current.messageId,
        role: 'assistant',
        text: complete ? current.fullText : `${trimmed}…`,
        personaId: current.personaId,
        time: demoNowLabel(),
      })
    }
    setStreamingState(null)
  }

  const startStreaming = (input: {
    threadId: string
    fullText: string
    personaId: string
  }) => {
    clearStreamTimer()
    const messageId = `assistant:${Date.now()}`
    if (reduced) {
      appendAssistantMessage(input.threadId, {
        id: messageId,
        role: 'assistant',
        text: input.fullText,
        personaId: input.personaId,
        time: demoNowLabel(),
      })
      return
    }
    const tokens = input.fullText.split(/(\s+)/).filter((token) => token.length > 0)
    setStreamingState({
      threadId: input.threadId,
      messageId,
      fullText: input.fullText,
      shown: '',
      personaId: input.personaId,
    })
    let index = 0
    let delayTicks = 9
    streamTimerRef.current = window.setInterval(() => {
      if (delayTicks > 0) {
        delayTicks -= 1
        return
      }
      index = Math.min(tokens.length, index + 2)
      const shown = tokens.slice(0, index).join('')
      const next = streamRef.current ? { ...streamRef.current, shown } : null
      if (next) setStreamingState(next)
      if (index >= tokens.length) completeStreaming(true)
    }, 28)
  }

  const sendMessage = (
    input: { text: string; hasAttachment: boolean },
    forceDraft = false,
  ) => {
    if (streamRef.current) return
    const trimmed = input.text.trim()
    if (!trimmed && !input.hasAttachment) return
    const text = trimmed || d.attachmentPrompt
    const userMessage: DemoMessage = {
      id: `user:${Date.now()}`,
      role: 'user',
      text,
      time: demoNowLabel(),
    }
    const targetThread = forceDraft
      ? undefined
      : activeThreadId
        ? threads.find((thread) => thread.id === activeThreadId)
        : undefined
    const replyPersonaId = targetThread
      ? personaSelection ?? targetThread.personaId
      : forceDraft
        ? 'nini'
        : personaSelection ?? 'nini'
    const seed = targetThread
      ? targetThread.messages.filter((message) => message.role === 'assistant').length
      : 0
    const fullText = pickDemoReply({
      threadId: targetThread?.demoId ?? null,
      text,
      hasAttachment: input.hasAttachment,
      seed,
    })

    if (!targetThread) {
      const newId = `custom:${Date.now()}`
      const newThread: DemoThread = {
        id: newId,
        title: makeDraftTitle(text),
        folderId: null,
        personaId: replyPersonaId,
        topic: null,
        pinned: false,
        time: d.justNow,
        suggestions: d.defaultSuggestions,
        messages: [userMessage],
      }
      setThreads((previous) => [newThread, ...previous])
      setActiveThreadId(newId)
      setActiveTab('chat')
      setStashOpen(false)
      startStreaming({ threadId: newId, fullText, personaId: replyPersonaId })
      return
    }

    setThreads((previous) =>
      previous.map((thread) =>
        thread.id === targetThread.id
          ? {
              ...thread,
              time: d.justNow,
              personaId: replyPersonaId,
              messages: [...thread.messages, userMessage],
            }
          : thread,
      ),
    )
    startStreaming({
      threadId: targetThread.id,
      fullText,
      personaId: replyPersonaId,
    })
  }

  const stopAudio = () => {
    useVoicePlayer.getState().stop()
  }

  const selectThread = (id: string) => {
    completeStreaming(false)
    const thread = threads.find((item) => item.id === id)
    setActiveThreadId(id)
    setActiveTab('chat')
    setStashOpen(false)
    setPersonaSelection(null)
    setMobileSidebarOpen(false)
    setSearchOpen(false)
    setShortcutsOpen(false)
    stopAudio()
    const folderId = thread?.folderId ?? null
    if (folderId) {
      setExpandedFolders((previous) =>
        previous[folderId] ? previous : { ...previous, [folderId]: true },
      )
    }
  }

  const startNewChat = () => {
    completeStreaming(false)
    setActiveThreadId(null)
    setActiveTab('chat')
    setStashOpen(false)
    setPersonaSelection(null)
    setMobileSidebarOpen(false)
    setSearchOpen(false)
    setShortcutsOpen(false)
    stopAudio()
    haptic('tap')
  }

  const openTool = (tab: DemoTab) => {
    completeStreaming(false)
    stopAudio()
    setStashOpen(false)
    setActiveTab(tab)
    setMobileSidebarOpen(false)
    setSearchOpen(false)
    setShortcutsOpen(false)
    haptic('tap')
  }

  const openStash = () => {
    completeStreaming(false)
    stopAudio()
    setStashOpen(true)
    setMobileSidebarOpen(false)
    setSearchOpen(false)
    setShortcutsOpen(false)
    haptic('tap')
  }

  const scrollToSection = (id: string) => {
    setMobileSidebarOpen(false)
    setShortcutsOpen(false)
    const node = document.getElementById(id)
    if (!node) return
    node.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    haptic('tap')
  }

  const openSearch = () => {
    setSearchQuery('')
    setSearchOpen(true)
    setShortcutsOpen(false)
    setMobileSidebarOpen(false)
  }

  const toggleFolder = (id: DemoFolderId) => {
    setExpandedFolders((previous) => ({ ...previous, [id]: !previous[id] }))
    haptic('tap')
  }

  useEffect(() => {
    if (pulse === 0) return
    setPulseOn(true)
    const timer = window.setTimeout(() => setPulseOn(false), 950)
    return () => window.clearTimeout(timer)
  }, [pulse])

  useEffect(() => {
    if (themePulse === 0) return
    if (reduced) return
    setThemeFlash(true)
    const timer = window.setTimeout(() => setThemeFlash(false), 520)
    return () => window.clearTimeout(timer)
  }, [themePulse, reduced])

  useEffect(() => {
    setStashOpen(false)
    setMobileSidebarOpen(false)
    setSearchOpen(false)
    setShortcutsOpen(false)
    if (activeTab !== 'chat') {
      completeStreaming(false)
      stopAudio()
    }
    // Only external `openTab`/sidebar view changes should reset overlays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, pulse])

  useEffect(() => {
    if (!searchOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searchOpen])

  useEffect(() => {
    if (!shortcutsOpen) return
    const close = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || target.closest('[data-slot="demo-shortcuts-root"]')) {
        return
      }
      setShortcutsOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShortcutsOpen(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [shortcutsOpen])

  useEffect(() => {
    return () => {
      if (streamTimerRef.current !== null) window.clearInterval(streamTimerRef.current)
      useVoicePlayer.getState().stop()
    }
  }, [])

  const pinnedThreads = threads.filter((thread) => thread.pinned)
  const folderViews = DEMO_FOLDERS.map((folder) => ({
    ...folder,
    name: d.folderNames[folder.id],
    threads: folder.threadIds
      .map((id) => threads.find((thread) => thread.id === id))
      .filter((thread): thread is DemoThread => thread !== undefined),
  }))
  const recentThreads = threads.filter(
    (thread) => !thread.pinned && thread.folderId === null,
  )

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const folderNames = copy.landing.dashboard.folderNames
    return threads.filter((thread) => {
      if (!query) return true
      const folderName = thread.folderId ? folderNames[thread.folderId] : ''
      return (
        thread.title.toLowerCase().includes(query) ||
        folderName.toLowerCase().includes(query)
      )
    })
  }, [searchQuery, threads])

  const viewTitle = stashOpen
    ? d.toolLabels.stash
    : activeTab === 'chat'
      ? (activeThread?.title ?? d.draftTitle)
      : d.toolLabels[activeTab]
  const viewCrumb =
    !stashOpen && activeTab === 'chat' && activeThread?.folderId
      ? d.folderNames[activeThread.folderId]
      : null

  const themeSwatchKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % THEME_ORDER.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + THEME_ORDER.length) % THEME_ORDER.length
    } else if (event.key === 'Home') {
      next = 0
    } else if (event.key === 'End') {
      next = THEME_ORDER.length - 1
    }
    if (next === null) return
    event.preventDefault()
    const id = THEME_ORDER[next]
    if (!id) return
    setDemoTheme(id)
    document.getElementById(`demo-theme-${id}`)?.focus({ preventScroll: true })
    haptic('tap')
  }

  const sidebarHiddenOnMobile = !mobileSidebarOpen

  const navButtonClass =
    'sidebar-row flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-xl px-2.5 text-left text-sm font-medium text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring sm:min-h-9'

  const sidebar = (
    <aside
      data-slot="demo-sidebar"
      aria-label={copy.sidebar.mobileTitle}
      className={cn(
        'absolute inset-y-0 left-0 z-30 flex w-[272px] max-w-[86%] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[transform,width] duration-200 ease-out motion-reduce:transition-none md:static md:z-auto md:max-w-none md:translate-x-0',
        sidebarHiddenOnMobile && 'invisible -translate-x-full md:visible',
        sidebarCollapsed ? 'md:w-[68px]' : 'md:w-[272px]',
      )}
    >
      <div className="flex min-w-0 items-center justify-between gap-1 px-2 pt-2 pb-1">
        <Link
          to="/"
          aria-label={copy.landing.nav.homeAria}
          className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-foreground/30 bg-paper">
            <NiniCat mood="idle" track className="pointer-events-none" />
          </span>
          <span
            className={cn(
              'flex min-w-0 items-center gap-1',
              sidebarCollapsed && 'md:hidden',
            )}
          >
            <span className="font-display text-xl leading-none tracking-tight text-foreground">
              NiNi
            </span>
            <PencilIcon
              aria-hidden="true"
              className="size-3.5 shrink-0 -rotate-12 text-primary"
            />
          </span>
        </Link>
        <button
          type="button"
          aria-label={d.menuClose}
          title={d.menuClose}
          onClick={() => setMobileSidebarOpen(false)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent md:hidden"
        >
          <XIcon aria-hidden="true" className="size-4.5" />
        </button>
        <button
          type="button"
          aria-label={d.sidebarToggle}
          title={d.sidebarToggle}
          onClick={() => setSidebarCollapsed((value) => !value)}
          className="hidden size-9 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent md:inline-flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpenIcon aria-hidden="true" className="size-4" />
          ) : (
            <PanelLeftCloseIcon aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>

      <div className="flex flex-col gap-1 px-2 pb-1">
        <button
          type="button"
          data-slot="demo-new-chat"
          onClick={startNewChat}
          title={copy.sidebar.newChat}
          className={cn(
            'sidebar-row sidebar-nav-emphasis flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl border-2 border-foreground/80 bg-sidebar-primary px-3 text-sm font-bold text-sidebar-primary-foreground shadow-ink transition-colors hover:bg-sidebar-primary/95',
            sidebarCollapsed && 'md:px-0',
          )}
        >
          <PlusIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className={cn('min-w-0 truncate', sidebarCollapsed && 'md:hidden')}>
            {copy.sidebar.newChat}
          </span>
        </button>

        <button
          type="button"
          data-slot="demo-search-trigger"
          onClick={openSearch}
          title={d.searchPlaceholder}
          className={cn(
            navButtonClass,
            'border border-sidebar-border/85 bg-sidebar/45 text-sidebar-foreground/80',
            sidebarCollapsed && 'md:justify-center md:px-0',
          )}
        >
          <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-left text-[13px] text-sidebar-foreground/75',
              sidebarCollapsed && 'md:hidden',
            )}
          >
            {d.searchPlaceholder}
          </span>
          <Kbd className={cn('ml-auto', sidebarCollapsed && 'md:hidden')}>⌘K</Kbd>
        </button>
      </div>

      <nav className="flex min-w-0 flex-col gap-0.5 px-2 pb-1" aria-label={d.liveLabel}>
        <button
          type="button"
          data-slot="demo-nav-stash"
          data-active={stashOpen ? 'true' : undefined}
          onClick={openStash}
          title={copy.nav.library}
          className={cn(
            navButtonClass,
            stashOpen && 'bg-sidebar-accent text-sidebar-accent-foreground',
            sidebarCollapsed && 'md:justify-center md:px-0',
          )}
        >
          <LibraryIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className={cn('min-w-0 flex-1 truncate', sidebarCollapsed && 'md:hidden')}>
            {copy.nav.library}
          </span>
        </button>

        <div className="min-w-0">
          <button
            type="button"
            data-slot="demo-studio-toggle"
            aria-expanded={studioOpen}
            aria-controls="demo-studio-panel"
            onClick={() => {
              setStudioOpen((value) => !value)
              haptic('tap')
            }}
            title={copy.sidebar.studio}
            className={cn(
              navButtonClass,
              sidebarCollapsed && 'md:justify-center md:px-0',
            )}
          >
            <LayersIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className={cn('min-w-0 flex-1 truncate', sidebarCollapsed && 'md:hidden')}>
              {copy.sidebar.studio}
            </span>
            <motion.span
              aria-hidden="true"
              animate={{ rotate: studioOpen ? 90 : 0 }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 480, damping: 28 }}
              className={cn(
                'inline-flex shrink-0 text-sidebar-foreground/60',
                sidebarCollapsed && 'md:hidden',
              )}
            >
              <ChevronRightIcon className="size-3.5" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {studioOpen && !sidebarCollapsed ? (
              <motion.div
                key="studio-panel"
                id="demo-studio-panel"
                initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="flex min-w-0 flex-col gap-0.5 pt-0.5 pl-2">
                  {(
                    [
                      ['game', Gamepad2Icon, copy.nav.games],
                      ['cheatsheet', NotebookPenIcon, copy.nav.cheatSheets],
                      ['visual', PresentationIcon, copy.sidebar.visuals],
                      ['flashcards', SquareStackIcon, copy.nav.flashcards],
                    ] as const
                  ).map(([tab, Icon, label]) => (
                    <button
                      key={tab}
                      type="button"
                      data-slot={`demo-nav-tool-${tab}`}
                      data-active={!stashOpen && activeTab === tab ? 'true' : undefined}
                      onClick={() => openTool(tab)}
                      className={cn(
                        navButtonClass,
                        'text-[13px] text-sidebar-foreground/85',
                        !stashOpen &&
                          activeTab === tab &&
                          'bg-sidebar-accent text-sidebar-accent-foreground',
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    data-slot="demo-nav-tool-quiz"
                    data-active={!stashOpen && activeTab === 'quiz' ? 'true' : undefined}
                    onClick={() => openTool('quiz')}
                    className={cn(
                      navButtonClass,
                      'text-[13px] text-sidebar-foreground/85',
                      !stashOpen &&
                        activeTab === 'quiz' &&
                        'bg-sidebar-accent text-sidebar-accent-foreground',
                    )}
                  >
                    <ListChecksIcon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">Exam centre</span>
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <button
          type="button"
          data-slot="demo-nav-characters"
          onClick={() => scrollToSection('teachers')}
          title={copy.nav.characters}
          className={cn(
            navButtonClass,
            sidebarCollapsed && 'md:justify-center md:px-0',
          )}
        >
          <UsersIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className={cn('min-w-0 flex-1 truncate', sidebarCollapsed && 'md:hidden')}>
            {copy.nav.characters}
          </span>
        </button>

        <button
          type="button"
          data-slot="demo-nav-progress"
          onClick={() => scrollToSection('tools')}
          title={copy.nav.progress}
          className={cn(
            navButtonClass,
            sidebarCollapsed && 'md:justify-center md:px-0',
          )}
        >
          <TrendingUpIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className={cn('min-w-0 flex-1 truncate', sidebarCollapsed && 'md:hidden')}>
            {copy.nav.progress}
          </span>
        </button>
      </nav>

      <div
        data-slot="demo-thread-list"
        className={cn(
          'min-h-0 flex-1 overflow-y-auto px-2 py-1 [scrollbar-width:thin]',
          sidebarCollapsed && 'md:hidden',
        )}
      >
        {pinnedThreads.length > 0 ? (
          <section aria-label={copy.sidebar.pinnedHeader} className="min-w-0 pb-1">
            <p className="px-2 pt-1.5 pb-1 font-mono text-[9px] font-bold tracking-[0.14em] text-sidebar-foreground/60 uppercase">
              {copy.sidebar.pinnedHeader}
            </p>
            <div className="flex min-w-0 flex-col gap-0.5">
              {pinnedThreads.map((thread) => (
                <ThreadRow
                  key={thread.id}
                  thread={thread}
                  active={activeThreadId === thread.id && activeTab === 'chat' && !stashOpen}
                  accent={notebookAccent(folderAccentIndex(thread.folderId))}
                  onSelect={selectThread}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section aria-label={copy.sidebar.notebooks} className="min-w-0 pb-1">
          <div className="flex items-center justify-between gap-2 px-2 pt-1.5 pb-1">
            <p className="font-mono text-[9px] font-bold tracking-[0.14em] text-sidebar-foreground/60 uppercase">
              {copy.sidebar.notebooks}
            </p>
            <span
              aria-hidden="true"
              className="inline-flex size-5 items-center justify-center rounded-md text-sidebar-foreground/55"
            >
              <PlusIcon className="size-3.5" />
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            {folderViews.map((folder) => {
              const open = expandedFolders[folder.id]
              const accent = notebookAccent(folder.colorIndex)
              const containsActive =
                activeTab === 'chat' &&
                !stashOpen &&
                activeThread?.folderId === folder.id
              const inlineThreads = folder.threads.filter((thread) => !thread.pinned)
              const countLabel = copy.notebooks.countLabel.replace(
                '{count}',
                String(folder.threads.length),
              )
              return (
                <div key={folder.id} className="min-w-0">
                  <div
                    data-slot="demo-folder-row"
                    data-folder-id={folder.id}
                    data-active={containsActive ? 'true' : undefined}
                    style={{ '--folder-accent': accent } as CSSProperties}
                    className="sidebar-folder-row sidebar-row flex min-w-0 items-center gap-0 rounded-xl"
                  >
                    <button
                      type="button"
                      aria-label={copy.folders.toggleChats}
                      title={copy.folders.toggleChats}
                      aria-expanded={open}
                      onClick={() => toggleFolder(folder.id)}
                      className="flex size-11 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/75 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring md:pointer-fine:size-8"
                    >
                      <motion.span
                        aria-hidden="true"
                        animate={{ rotate: open ? 90 : 0 }}
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 480, damping: 28 }
                        }
                        className="inline-flex shrink-0"
                      >
                        <ChevronRightIcon className="size-4 shrink-0" />
                      </motion.span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFolder(folder.id)}
                      title={folder.name}
                      className="flex min-w-0 flex-1 items-center gap-1.5 self-stretch rounded-lg px-1 text-left text-sm font-medium text-sidebar-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                    >
                      <NotebookIcon
                        icon={folder.icon}
                        colorIndex={folder.colorIndex}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    </button>
                    <span
                      aria-label={countLabel}
                      title={countLabel}
                      className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-sidebar-foreground"
                      style={{ backgroundColor: notebookTint(folder.colorIndex, 20) }}
                    >
                      {folder.threads.length}
                    </span>
                    <button
                      type="button"
                      aria-label={d.newChatHere.replace('{name}', folder.name)}
                      title={d.newChatHere.replace('{name}', folder.name)}
                      onClick={startNewChat}
                      className="mr-1 hidden size-7 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent md:inline-flex"
                    >
                      <PlusIcon aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                  <AnimatePresence initial={false}>
                    {open ? (
                      <motion.div
                        key="folder-panel"
                        initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{
                          duration: reduced ? 0 : 0.16,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="overflow-hidden"
                      >
                        <div
                          className="mt-0.5 ml-[1.15rem] min-w-0 border-l-2 pl-1.5"
                          style={{ borderColor: notebookTint(folder.colorIndex, 44) }}
                        >
                          <div className="flex min-w-0 flex-col gap-0.5 py-0.5">
                            {inlineThreads.map((thread) => (
                              <ThreadRow
                                key={thread.id}
                                thread={thread}
                                active={
                                  activeThreadId === thread.id &&
                                  activeTab === 'chat' &&
                                  !stashOpen
                                }
                                accent={accent}
                                onSelect={selectThread}
                              />
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </section>

        <section aria-label={d.recentLabel} className="min-w-0 pb-1">
          <p className="px-2 pt-1.5 pb-1 font-mono text-[9px] font-bold tracking-[0.14em] text-sidebar-foreground/60 uppercase">
            {d.recentLabel}
          </p>
          <div className="flex min-w-0 flex-col gap-0.5">
            {recentThreads.map((thread) => (
              <ThreadRow
                key={thread.id}
                thread={thread}
                active={activeThreadId === thread.id && activeTab === 'chat' && !stashOpen}
                accent="var(--sidebar-primary)"
                onSelect={selectThread}
              />
            ))}
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 z-header shrink-0 border-t border-sidebar-border bg-sidebar px-2 pt-1 pb-2">
        <div
          data-slot="demo-profile"
          className={cn(
            'flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 text-sidebar-foreground',
            sidebarCollapsed && 'md:justify-center md:px-0',
          )}
        >
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-foreground/30 bg-sticky font-display text-sm leading-none text-hl-ink"
          >
            {Array.from(d.profile.name)[0]?.toUpperCase() ?? 'R'}
          </span>
          <span className={cn('min-w-0 flex-1', sidebarCollapsed && 'md:hidden')}>
            <span className="block truncate text-sm leading-none font-medium">
              {d.profile.name}
            </span>
            <span className="mt-1 block truncate font-hand text-[10px] leading-none font-bold text-sidebar-foreground/65">
              {d.profile.meta}
            </span>
          </span>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full border border-sidebar-border bg-background/70 px-2 py-1 font-hand text-[10px] font-bold text-sidebar-foreground',
              sidebarCollapsed && 'md:hidden',
            )}
          >
            {d.profile.streak}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              'size-3.5 shrink-0 text-sidebar-foreground/55',
              sidebarCollapsed && 'md:hidden',
            )}
          />
        </div>
      </div>
    </aside>
  )

  return (
    <div data-slot="landing-demo" className="relative mx-auto w-full max-w-[1140px] text-left">
      <div
        aria-hidden="true"
        data-theme={demoTheme}
        className="pointer-events-none absolute inset-x-10 top-10 bottom-0 rounded-[40px] opacity-35 blur-3xl transition-colors duration-500 motion-reduce:transition-none"
        style={{ background: 'var(--primary)' }}
      />

      <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div
          data-slot="landing-demo-toolbar"
          className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full border border-ld-ink/15 bg-white/90 px-3 py-1.5 shadow-[0_10px_24px_-18px_rgba(16,34,82,0.45)] backdrop-blur"
        >
          <span className="relative flex size-2 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#37b56a] opacity-55 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-[#37b56a]" />
          </span>
          <span className="min-w-0 truncate font-hand text-xs font-bold text-ld-ink sm:text-sm">
            {d.liveLabel}
          </span>
          <span className="hidden min-w-0 truncate font-mono text-[10px] tracking-wide text-ld-muted lg:inline">
            · {d.liveHint}
          </span>
        </div>

        <div
          data-slot="landing-theme-picker"
          role="radiogroup"
          aria-label={d.themeAria}
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-ld-ink/15 bg-white/90 p-1 shadow-[0_10px_24px_-18px_rgba(16,34,82,0.45)] backdrop-blur ld-scrollbar-none"
        >
          <span className="inline-flex shrink-0 items-center gap-1 pr-0 pl-2 font-hand text-[11px] font-bold text-ld-muted min-[360px]:pr-1">
            <PaletteIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="hidden min-[360px]:inline">{d.themeLabel}</span>
          </span>
          {THEME_ORDER.map((id, index) => {
            const selected = demoTheme === id
            return (
              <button
                key={id}
                id={`demo-theme-${id}`}
                type="button"
                role="radio"
                data-theme={id}
                data-slot="theme-swatch"
                data-selected={selected ? 'true' : undefined}
                aria-checked={selected}
                aria-label={THEMES[id].label}
                title={`${THEMES[id].label} · ${d.themeNote}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  setDemoTheme(id)
                  haptic('tap')
                }}
                onKeyDown={(event) => themeSwatchKeyDown(event, index)}
                className={cn(
                  'relative inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 outline-none transition-[transform,box-shadow,border-color] duration-150 focus-visible:ring-2 focus-visible:ring-ld-blue sm:size-7',
                  selected
                    ? 'scale-105 border-foreground shadow-[0_0_0_2px_var(--background),0_0_0_3.5px_var(--foreground)]'
                    : 'border-transparent hover:-translate-y-0.5 hover:border-foreground/35',
                )}
              >
                <span
                  aria-hidden="true"
                  className="block size-4.5 rounded-full border border-black/15 shadow-inner sm:size-4"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--primary) 0 48%, var(--hl-1) 48% 78%, var(--paper) 78% 100%)',
                  }}
                />
              </button>
            )
          })}
          <span className="hidden shrink-0 pr-2 pl-1 font-hand text-[11px] font-bold text-ld-ink sm:inline">
            {THEMES[demoTheme].label}
          </span>
        </div>
      </div>

      <div
        data-slot="landing-dashboard"
        data-theme={demoTheme}
        data-demo-theme={demoTheme}
        className={cn(
          'ld-demo-window relative flex h-[660px] overflow-hidden rounded-[22px] border-2 border-ld-ink bg-background text-foreground shadow-[0_32px_90px_-32px_rgba(8,28,64,0.62)] transition-colors duration-300 sm:h-[740px] sm:rounded-[26px] sm:border-[3px] motion-reduce:transition-none',
          isDarkTheme(demoTheme) && 'dark',
          pulseOn && 'ld-demo-pulse',
          themeFlash && 'ld-theme-flash',
        )}
      >
        {sidebar}

        {mobileSidebarOpen ? (
          <button
            type="button"
            aria-label={d.menuClose}
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 z-20 cursor-default bg-black/35 backdrop-blur-[1px] md:hidden"
          />
        ) : null}

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground">
          <header
            data-slot="demo-header"
            className="relative z-10 flex min-h-14 shrink-0 items-center gap-1.5 border-b border-border bg-background px-2 py-1 sm:gap-2 sm:px-4"
          >
            <button
              type="button"
              aria-label={d.menuOpen}
              title={d.menuOpen}
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground/80 hover:bg-accent md:hidden"
            >
              <MenuIcon aria-hidden="true" className="size-4.5" />
            </button>

            {activeTab !== 'chat' || stashOpen ? (
              <button
                type="button"
                data-slot="demo-back-to-chat"
                onClick={() => {
                  setStashOpen(false)
                  setActiveTab('chat')
                  stopAudio()
                }}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
              >
                <ChevronLeftIcon aria-hidden="true" className="size-3.5" />
                <span className="hidden sm:inline">{d.toolBack}</span>
              </button>
            ) : null}

            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {viewCrumb ? (
                <>
                  <span className="hidden shrink-0 font-hand text-xs leading-none font-bold text-muted-foreground sm:inline">
                    {viewCrumb}
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden shrink-0 text-xs text-muted-foreground/70 sm:inline"
                  >
                    /
                  </span>
                </>
              ) : null}
              <h2
                id="landing-demo-view-title"
                tabIndex={-1}
                data-slot="landing-dashboard-view-title"
                className="min-w-0 truncate font-sans text-sm leading-tight font-semibold tracking-tight text-foreground outline-none sm:text-lg"
              >
                {viewTitle}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <div
                data-slot="demo-shortcuts-root"
                className="relative hidden lg:block"
              >
                <button
                  type="button"
                  data-slot="demo-shortcuts"
                  aria-expanded={shortcutsOpen}
                  onClick={() => setShortcutsOpen((value) => !value)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card/70 px-2.5 font-hand text-xs font-bold text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted hover:text-foreground"
                >
                  <KeyboardIcon aria-hidden="true" className="size-3.5" />
                  {copy.shortcuts.trigger}
                </button>
                {shortcutsOpen ? (
                  <div
                    role="dialog"
                    aria-label={copy.shortcuts.title}
                    className="ld-menu-in absolute top-full right-0 z-40 mt-2 w-64 rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"
                  >
                    <p className="px-1.5 pb-1.5 font-display text-sm leading-none">
                      {copy.shortcuts.title}
                    </p>
                    <ul className="flex flex-col gap-1">
                      <li className="flex min-h-9 items-center justify-between gap-2 rounded-lg px-1.5 text-xs">
                        <span className="min-w-0 truncate">{copy.command.trigger}</span>
                        <Kbd>⌘K</Kbd>
                      </li>
                      <li className="flex min-h-9 items-center justify-between gap-2 rounded-lg px-1.5 text-xs">
                        <span className="min-w-0 truncate">{copy.sidebar.profile.settings}</span>
                        <Kbd>⌘,</Kbd>
                      </li>
                      <li className="flex min-h-9 items-center justify-between gap-2 rounded-lg px-1.5 text-xs">
                        <span className="min-w-0 truncate">{copy.shortcuts.trigger}</span>
                        <Kbd>?</Kbd>
                      </li>
                    </ul>
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                data-slot="demo-quiz-button"
                aria-label={copy.landing.hero.appHeader.quiz}
                title={copy.landing.hero.appHeader.quiz}
                onClick={() => openTool('quiz')}
                className="inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground transition-colors hover:bg-accent sm:h-9 sm:w-auto sm:px-3"
              >
                <ListChecksIcon aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">{copy.landing.hero.appHeader.quiz}</span>
              </button>

              <span
                data-slot="demo-meter"
                role="img"
                aria-label={copy.chat.context.aria.replace('{percent}', '7')}
                className="hidden min-h-11 shrink-0 items-center gap-1 rounded-full border border-border bg-card/70 px-2.5 font-hand text-xs text-muted-foreground min-[360px]:inline-flex sm:min-h-9"
              >
                <BrainIcon aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="hidden leading-none sm:inline">
                  {copy.chat.context.chipLabel}
                </span>
                <span className="leading-none tabular-nums">7%</span>
              </span>

              <Link
                to="/chat"
                className="hidden min-h-9 shrink-0 items-center gap-1 rounded-full border-2 border-foreground/80 bg-background px-2.5 text-[11px] font-bold text-foreground shadow-ink transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-accent xl:inline-flex"
              >
                {copy.landing.nav.openChatShort}
                <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </header>

          {stashOpen ? (
            <DashboardStash onOpenChat={() => selectThread('newton')} />
          ) : activeTab === 'chat' ? (
            <DashboardChat
              key={activeThreadId ?? 'draft'}
              threadKey={activeThreadId ?? 'draft'}
              messages={activeThread?.messages ?? []}
              streaming={activeStreaming}
              persona={activePersona}
              suggestions={
                activeThread ? activeThread.suggestions : d.draftSuggestions
              }
              isDraft={activeThread === null}
              onSelectPersona={(id) => {
                setPersonaSelection(id)
                haptic('tap')
              }}
              onSend={sendMessage}
              onStopStreaming={() => completeStreaming(false)}
              onOpenTool={openTool}
            />
          ) : (
            <div
              data-slot="landing-demo-tool-view"
              data-tool={activeTab}
              className="ld-view-in min-h-0 flex-1 overflow-y-auto bg-background px-3 py-3 sm:px-5 sm:py-5 [scrollbar-width:thin]"
            >
              <div className="mx-auto min-h-full w-full max-w-[980px]">
                <div className="min-h-full rounded-2xl border border-border bg-[#fffdf8] p-3 text-ld-ink shadow-sm sm:p-5">
                  {renderTool(activeTab)}
                </div>
              </div>
            </div>
          )}
        </div>

        <AnimatePresence>
          {searchOpen ? (
            <motion.div
              key="search"
              data-slot="landing-demo-search"
              initial={reduced ? { opacity: 0 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.15 }}
              onClick={(event) => {
                if (event.target === event.currentTarget) setSearchOpen(false)
              }}
              className="absolute inset-0 z-40 flex items-start justify-center bg-black/35 p-3 pt-8 backdrop-blur-[1px] sm:p-6 sm:pt-12"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={d.searchTitle}
                className="ld-menu-in flex w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-foreground/80 bg-popover text-popover-foreground shadow-2xl"
              >
                <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
                  <SearchIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={d.searchPlaceholder}
                    aria-label={d.searchAria}
                    className="min-h-10 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-sm"
                  />
                  <button
                    type="button"
                    aria-label={d.searchClose}
                    title={d.searchClose}
                    onClick={() => setSearchOpen(false)}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <XIcon aria-hidden="true" className="size-4" />
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin]">
                  <p className="px-2 pt-1 pb-1 font-hand text-[11px] font-bold text-muted-foreground">
                    {d.searchTitle}
                  </p>
                  {searchResults.length === 0 ? (
                    <p className="px-2 py-3 text-sm text-muted-foreground">{d.searchEmpty}</p>
                  ) : (
                    searchResults.map((thread) => (
                      <button
                        key={thread.id}
                        type="button"
                        data-slot="demo-search-result"
                        onClick={() => selectThread(thread.id)}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: notebookAccent(
                              folderAccentIndex(thread.folderId),
                            ),
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {thread.title}
                        </span>
                        <span className="shrink-0 font-hand text-[11px] font-bold text-muted-foreground">
                          {thread.folderId ? d.folderNames[thread.folderId] : d.recentLabel}
                        </span>
                      </button>
                    ))
                  )}
                  <p className="px-2 pt-3 pb-1 font-hand text-[11px] font-bold text-muted-foreground">
                    {d.searchQuick}
                  </p>
                  {d.draftSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      data-slot="demo-search-prompt"
                      onClick={() => {
                        setSearchOpen(false)
                        setActiveTab('chat')
                        setStashOpen(false)
                        completeStreaming(false)
                        stopAudio()
                        setActiveThreadId(null)
                        setPersonaSelection(null)
                        sendMessage({ text: prompt, hasAttachment: false }, true)
                        haptic('tap')
                      }}
                      className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <ListChecksIcon
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-primary"
                      />
                      <span className="min-w-0 flex-1 truncate">{prompt}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
                  <span className="min-w-0 truncate font-hand text-[11px] font-bold text-muted-foreground">
                    {d.searchHint}
                  </span>
                  <Kbd>Esc</Kbd>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="min-w-0 font-hand text-[11px] leading-snug font-bold text-ld-muted">
          {d.demoNote}
        </p>
        <p className="min-w-0 font-mono text-[9px] leading-snug tracking-wide text-ld-muted/85 uppercase sm:text-[10px]">
          {d.voiceSampleNote}
        </p>
      </div>
    </div>
  )
}
