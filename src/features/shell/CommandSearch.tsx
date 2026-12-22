import { useCallback, useEffect, useRef, useState } from 'react'
import type { ComponentType, ReactNode, RefObject, SVGProps } from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { useCommandState } from 'cmdk'
import { useNavigate } from 'react-router'
import { stripEmDashes } from '@shared/text'
import {
  Gamepad2Icon,
  LibraryIcon,
  MessageSquareIcon,
  NotebookPenIcon,
  PinIcon,
  PlusIcon,
  PresentationIcon,
  SettingsIcon,
  SquareStackIcon,
  TrendingUpIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react'
import { Mascot } from '@/components/brand/Mascot'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Kbd } from '@/components/ui/kbd'
import { copy } from '@/copy'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { usePersonas } from '@/features/personas/usePersonas'
import { useIsMobile } from '@/hooks/use-mobile'
import type { Notebook, Thread } from '@/lib/db'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { usePlatform } from '@/lib/platform'
import { useNotebooks } from '@/lib/repos/notebooks'
import { useThreads } from '@/lib/repos/threads'
import { formatAgo } from '@/lib/time-ago'
import { useCommandSearch } from '@/stores/command-search'

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>

type QuickAction = {
  id: string
  to: string
  label: string
  /** Search text stays identical to the pre-redesign palette so cmdk matching does not change. */
  value: string
  icon: IconComponent
}

/** Quick actions keep every destination the old flat action list had, in launcher order. */
const QUICK_ACTIONS: readonly QuickAction[] = [
  {
    id: 'new-chat',
    to: '/',
    label: copy.sidebar.newChat,
    value: `${copy.sidebar.newChat} action new chat`,
    icon: PlusIcon,
  },
  {
    id: 'settings',
    to: '/settings',
    label: copy.nav.settings,
    value: `${copy.nav.settings} action settings`,
    icon: SettingsIcon,
  },
  {
    id: 'progress',
    to: '/progress',
    label: copy.nav.progress,
    value: `${copy.nav.progress} action progress`,
    icon: TrendingUpIcon,
  },
  {
    id: 'library',
    to: '/library',
    label: copy.nav.library,
    value: `${copy.nav.library} action stash library`,
    icon: LibraryIcon,
  },
  {
    id: 'flashcards',
    to: '/flashcards',
    label: copy.nav.flashcards,
    value: `${copy.nav.flashcards} action flashcards cards flip revision`,
    icon: SquareStackIcon,
  },
  {
    id: 'characters',
    to: '/characters',
    label: copy.nav.characters,
    value: `${copy.nav.characters} action characters studio`,
    icon: UsersIcon,
  },
  {
    id: 'games',
    to: '/games',
    label: copy.nav.games,
    value: `${copy.nav.games} action games mini games`,
    icon: Gamepad2Icon,
  },
  {
    id: 'cheatsheets',
    to: '/cheatsheets',
    label: copy.nav.cheatSheets,
    value: `${copy.nav.cheatSheets} action cheat sheets notes`,
    icon: NotebookPenIcon,
  },
  {
    id: 'visualisations',
    to: '/visualisations',
    label: copy.nav.visualisations,
    value: `${copy.nav.visualisations} action visualisations visuals poster`,
    icon: PresentationIcon,
  },
  {
    id: 'all-chats',
    to: '/chats',
    label: copy.chats.title,
    value: `${copy.chats.title} action all chats history list`,
    icon: MessageSquareIcon,
  },
]

/** Group headings wear Kalam (the hand-written margin note voice), everything else stays quiet. */
function GroupHeading({ children }: { children: ReactNode }) {
  return (
    <span className="font-hand text-sm leading-tight font-bold tracking-wide text-muted-foreground">
      {children}
    </span>
  )
}

/** Visually hidden polite announcement of how many palette results match the query. */
function ResultAnnouncer() {
  const count = useCommandState((state) => state.filtered.count)
  const message =
    count === 0
      ? copy.command.resultCount.zero
      : count === 1
        ? copy.command.resultCount.one
        : copy.command.resultCount.many.replace('{count}', String(count))
  return (
    <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </p>
  )
}

function PaletteEmpty({ onNewChat }: { onNewChat: () => void }) {
  return (
    <div
      data-slot="command-empty-state"
      className="flex min-w-0 flex-col items-center gap-3 px-4 py-8 text-center"
    >
      <Mascot mood="peek" size="lg" decorative />
      <p className="max-w-xs min-w-0 font-hand text-sm leading-snug text-muted-foreground text-balance wrap-break-word">
        {copy.empty.searchNoResults}
      </p>
      <Button
        type="button"
        variant="stamp"
        className="min-h-11 max-w-full min-w-0 px-4"
        onClick={onNewChat}
      >
        <PlusIcon aria-hidden="true" />
        {copy.command.emptyAction}
      </Button>
    </div>
  )
}

function QuickActionsGroup({
  onNavigate,
  touch,
}: {
  onNavigate: (to: string) => void
  touch: boolean
}) {
  return (
    <CommandGroup
      heading={<GroupHeading>{copy.command.actionsGroup}</GroupHeading>}
      className="min-w-0 px-1"
    >
      <div className={cn('grid min-w-0 grid-cols-1 gap-1', !touch && 'sm:grid-cols-2')}>
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon
          return (
            <CommandItem
              key={action.id}
              data-slot="command-quick-action"
              value={action.value}
              onSelect={() => onNavigate(action.to)}
              className="min-h-11 w-full min-w-0 gap-2 rounded-lg border border-border/70 bg-card/60 px-2 py-1.5 text-left text-sm font-medium data-selected:border-foreground/70 data-selected:bg-accent/70 data-selected:text-foreground [&>svg:last-child]:hidden"
            >
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border/70 bg-paper text-foreground"
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1 leading-snug wrap-break-word">
                {action.label}
              </span>
            </CommandItem>
          )
        })}
      </div>
    </CommandGroup>
  )
}

function RecentChatsGroup({
  threads,
  now,
  onNavigate,
}: {
  threads: readonly Thread[]
  now: number
  onNavigate: (to: string) => void
}) {
  const personas = usePersonas()
  const { reduced } = useMotionPrefs()
  if (threads.length === 0) return null

  return (
    <CommandGroup
      heading={<GroupHeading>{copy.command.threadsGroup}</GroupHeading>}
      className="min-w-0 px-1"
    >
      {threads.map((thread) => {
        const title = stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending
        const pending = thread.titleStatus === 'pending'
        const persona = personas.get(thread.personaId)
        return (
          <CommandItem
            key={thread.id}
            data-slot="command-thread"
            value={`${title} ${thread.id}`}
            onSelect={() => onNavigate(`/c/${thread.id}`)}
            className="min-h-11 min-w-0 gap-2.5 rounded-lg px-2 py-1.5 data-selected:bg-accent/70 [&>svg:last-child]:hidden"
          >
            <PersonaAvatar persona={persona} size="sm" className="size-7" />
            <span
              title={pending ? undefined : title}
              className={cn(
                'min-w-0 flex-1 truncate text-left text-sm',
                pending && (reduced ? 'shimmer-none' : 'shimmer motion-reduce:shimmer-none'),
              )}
            >
              {title}
            </span>
            {thread.pinned ? (
              <span className="inline-flex shrink-0 items-center text-margin">
                <PinIcon aria-hidden="true" className="size-3.5" />
                <span className="sr-only">{copy.sidebar.thread.pinnedBadge}</span>
              </span>
            ) : null}
            <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {formatAgo(thread.updatedAt, now)}
            </span>
          </CommandItem>
        )
      })}
    </CommandGroup>
  )
}

function FoldersGroup({
  notebooks,
  onNavigate,
}: {
  notebooks: readonly Notebook[]
  onNavigate: (to: string) => void
}) {
  if (notebooks.length === 0) return null

  return (
    <>
      <CommandGroup
        heading={<GroupHeading>{copy.command.notebooksGroup}</GroupHeading>}
        className="min-w-0 px-1"
      >
        {notebooks.map((notebook) => (
          <CommandItem
            key={notebook.id}
            data-slot="command-folder"
            value={`${notebook.name} folder notebook open ${notebook.id}`}
            onSelect={() => onNavigate(`/f/${encodeURIComponent(notebook.id)}`)}
            className="min-h-11 min-w-0 gap-2 rounded-lg px-2 py-1.5 [&>svg:last-child]:hidden"
          >
            <NotebookIcon
              icon={notebook.icon}
              emoji={notebook.emoji}
              colorIndex={notebook.colorIndex}
              size="sm"
            />
            <span title={notebook.name} className="min-w-0 flex-1 truncate text-left text-sm">
              {notebook.name}
            </span>
          </CommandItem>
        ))}
      </CommandGroup>

      <CommandGroup
        heading={<GroupHeading>{copy.folders.newChatGroup}</GroupHeading>}
        className="min-w-0 px-1"
      >
        {notebooks.slice(0, 5).map((notebook) => {
          const label = copy.folders.newChatIn.replace('{name}', notebook.name)
          return (
            <CommandItem
              key={notebook.id}
              data-slot="command-folder-new-chat"
              value={`${label} new chat folder ${notebook.id}`}
              onSelect={() => onNavigate(`/chat?folder=${encodeURIComponent(notebook.id)}`)}
              className="min-h-11 min-w-0 gap-2 rounded-lg px-2 py-1.5 [&>svg:last-child]:hidden"
            >
              <PlusIcon aria-hidden="true" />
              <span title={label} className="min-w-0 flex-1 truncate text-left text-sm">
                {label}
              </span>
            </CommandItem>
          )
        })}
      </CommandGroup>
    </>
  )
}

/** Desktop-only footer legend; touch surfaces omit the keyboard hints entirely. */
function PaletteLegend() {
  return (
    <div
      data-slot="command-legend"
      role="group"
      aria-label={copy.command.legend.label}
      className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/70 px-3 py-1.5 text-xs text-muted-foreground"
    >
      <span className="inline-flex items-center gap-1.5">
        <Kbd>{copy.command.legend.keys.up}</Kbd>
        <Kbd>{copy.command.legend.keys.down}</Kbd>
        <span>{copy.command.legend.navigate}</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Kbd>{copy.command.legend.keys.enter}</Kbd>
        <span>{copy.command.legend.open}</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Kbd>{copy.command.legend.keys.escape}</Kbd>
        <span>{copy.command.legend.close}</span>
      </span>
    </div>
  )
}

type PaletteContentProps = {
  query: string
  onQueryChange: (value: string) => void
  onNavigate: (to: string) => void
  threads: readonly Thread[]
  notebooks: readonly Notebook[]
  /** Drawer layout: the list fills the sheet and keeps safe-area bottom padding. */
  fill?: boolean
  /** Compact phone layout: single-column quick actions. */
  touch?: boolean
  /** Show the desktop key legend (hidden on touch). */
  showLegend?: boolean
  /** Preview the no-results state without filtering. */
  forceEmpty?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
}

/** Palette body shared by the live dialog/drawer and the kitchen-sink static preview. */
function PaletteContent({
  query,
  onQueryChange,
  onNavigate,
  threads,
  notebooks,
  fill = false,
  touch = false,
  showLegend = false,
  forceEmpty = false,
  inputRef,
}: PaletteContentProps) {
  const [now, setNow] = useState(() => Date.now())

  // Relative times stay fresh while the palette is open; the interval stops on close.
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return (
    <Command
      label={copy.command.inputLabel}
      className={cn(
        'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-none! bg-transparent p-0 text-foreground',
        fill ? 'h-full flex-1' : 'h-auto! w-full flex-1',
      )}
    >
      <div className="shrink-0 border-b border-border/70 px-1 pt-1 pb-1.5">
        <CommandInput
          ref={inputRef}
          value={query}
          onValueChange={onQueryChange}
          placeholder={copy.command.inputPlaceholder}
          aria-label={copy.command.inputLabel}
          className="h-11 text-base sm:text-base"
        />
      </div>

      <CommandList
        className={cn(
          'max-h-none min-h-0 flex-1 scroll-py-1 overflow-x-hidden overflow-y-auto overscroll-contain',
          fill ? 'pb-[max(env(safe-area-inset-bottom),0.75rem)]' : 'pb-1.5',
        )}
      >
        <ResultAnnouncer />
        {forceEmpty ? (
          <PaletteEmpty onNewChat={() => onNavigate('/')} />
        ) : (
          <>
            <CommandEmpty className="p-0">
              <PaletteEmpty onNewChat={() => onNavigate('/')} />
            </CommandEmpty>
            <QuickActionsGroup onNavigate={onNavigate} touch={touch} />
            <RecentChatsGroup threads={threads} now={now} onNavigate={onNavigate} />
            <FoldersGroup notebooks={notebooks} onNavigate={onNavigate} />
          </>
        )}
      </CommandList>

      {showLegend ? <PaletteLegend /> : null}
    </Command>
  )
}

/**
 * ⌘K / Ctrl-K doubt launcher over chats, folders and quick actions, mounted once
 * in the shell. Desktop: paper `Dialog` (spring.gentle entry, reduced fade);
 * phone: full-height bottom `Drawer` with a 44 px close button.
 */
export function CommandSearch() {
  const open = useCommandSearch((state) => state.open)
  const setOpen = useCommandSearch((state) => state.setOpen)
  const [query, setQuery] = useState('')
  const isMobile = useIsMobile()
  const platform = usePlatform()
  const { reduced } = useMotionPrefs()
  const navigate = useNavigate()
  const threads = useThreads()
  const notebooks = useNotebooks()
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  // Base UI captures `activeElement` at open to restore focus; keep our own
  // fallback for the lazy-mounted palette and the mobile sidebar that closes.
  const restoreFocus = useCallback(() => {
    const target = previousFocusRef.current
    previousFocusRef.current = null
    requestAnimationFrame(() => {
      const isVisible = (el: HTMLElement | null): el is HTMLElement =>
        el !== null && el.isConnected && el.getBoundingClientRect().width > 0
      const candidates: (HTMLElement | null)[] = [
        target,
        document.querySelector<HTMLElement>('[data-search-trigger="true"]'),
        document.querySelector<HTMLElement>('[data-sidebar="trigger"]'),
      ]
      candidates.find(isVisible)?.focus({ preventScroll: true })
    })
  }, [])

  // Focus the palette input once the dialog or drawer mounts, after Base UI's
  // focus manager has recorded the element to return to.
  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    let attempts = 0
    let frame = 0
    const focusInput = () => {
      const input = inputRef.current
      if (input) {
        input.focus({ preventScroll: true })
        return
      }
      attempts += 1
      if (attempts < 6) frame = requestAnimationFrame(focusInput)
    }
    frame = requestAnimationFrame(focusInput)
    return () => cancelAnimationFrame(frame)
  }, [open])

  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next)
      if (!next) {
        setQuery('')
        restoreFocus()
      }
    },
    [setOpen, restoreFocus],
  )

  const handleNavigate = useCallback(
    (to: string) => {
      handleOpenChange(false)
      navigate(to)
    },
    [handleOpenChange, navigate],
  )

  const content = (
    <PaletteContent
      query={query}
      onQueryChange={setQuery}
      onNavigate={handleNavigate}
      threads={threads}
      notebooks={notebooks}
      fill={isMobile}
      touch={isMobile}
      showLegend={platform.desktop}
      inputRef={inputRef}
    />
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerContent className="h-dvh max-h-dvh rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]">
          <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-1">
            <DrawerHeader className="min-w-0 flex-1 p-0 pb-1 text-left">
              <DrawerTitle className="min-w-0 font-hand text-base font-bold text-muted-foreground">
                {copy.command.title}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 text-xs leading-snug wrap-break-word">
                {copy.command.description}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.common.close}
                />
              }
            >
              <XIcon aria-hidden="true" />
            </DrawerClose>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2 pb-0">
            {content}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-12 translate-y-0 flex max-h-[calc(100dvh-3rem)] w-full flex-col gap-0 overflow-hidden rounded-xl border-0 bg-transparent p-0 shadow-none! ring-0 duration-150 data-open:animate-none! sm:max-w-xl"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{copy.command.title}</DialogTitle>
          <DialogDescription>{copy.command.description}</DialogDescription>
        </DialogHeader>
        <motion.div
          data-slot="command-panel"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          transition={reduced ? { duration: duration.fast, ease: ease.out } : spring.gentle}
          className="flex max-h-[min(38rem,calc(100dvh-7rem))] min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink"
        >
          {content}
        </motion.div>
      </DialogContent>
    </Dialog>
  )
}

export type CommandSearchPreviewProps = {
  threads?: readonly Thread[]
  notebooks?: readonly Notebook[]
  /** Preview the no-results state instead of the list. */
  empty?: boolean
  /** Compact phone layout: single-column list, no keyboard legend. */
  touch?: boolean
  /** Prefilled query (useful for the empty-state preview). */
  initialQuery?: string
  className?: string
}

/** Static preview of the palette paper panel for /dev/kitchen-sink; no store or navigation. */
export function CommandSearchPreview({
  threads = [],
  notebooks = [],
  empty = false,
  touch = false,
  initialQuery = '',
  className,
}: CommandSearchPreviewProps) {
  const [query, setQuery] = useState(initialQuery)
  return (
    <div
      data-slot="command-search-preview"
      data-touch={touch ? 'true' : undefined}
      className={cn(
        'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
        !touch && 'max-h-[min(38rem,calc(100dvh-7rem))]',
        className,
      )}
    >
      <PaletteContent
        query={query}
        onQueryChange={setQuery}
        onNavigate={() => {}}
        threads={threads}
        notebooks={notebooks}
        fill={touch}
        touch={touch}
        showLegend={!touch}
        forceEmpty={empty}
      />
    </div>
  )
}
