// src/features/chats/ChatsParts.tsx, presentational pieces of the All chats
// library (`/chats`, docs/design-system.md §7): sticky paper toolbar,
// highlighter filter chips with counts, paper rows (normal, select mode and
// inline rename), the sticky paper bulk bar and the two doodle-backed empty
// states. Filtering, sorting, bulk handlers and undo stay in AllChatsRoute.
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowUpDownIcon,
  CheckIcon,
  ChevronDownIcon,
  FolderInputIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Item, ItemActions, ItemContent, ItemTitle } from '@/components/ui/item'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { notebookAccent, notebookTint } from '@/lib/notebook-style'
import { formatAgo } from '@/lib/time-ago'
import { MoveToFolderMenu } from '@/features/shell/MoveToFolderMenu'
import { ThreadActionsMenu } from '@/features/shell/ThreadActionsMenu'
import { ThreadRenameInput } from '@/features/shell/ThreadRenameInput'
import type { ThreadRenameOutcome } from '@/features/shell/ThreadRenameInput'

export type ChatsSortKey = 'newest' | 'oldest' | 'name'
export type ChatsFolderFilter = 'all' | 'none' | (string & {})

const SORT_KEYS: readonly ChatsSortKey[] = ['newest', 'oldest', 'name']

const SORT_LABEL: Record<ChatsSortKey, string> = {
  newest: copy.chats.sortNewest,
  oldest: copy.chats.sortOldest,
  name: copy.chats.sortName,
}

export type ChatsToolbarProps = {
  query: string
  onQueryChange: (value: string) => void
  sort: ChatsSortKey
  onSortChange: (value: ChatsSortKey) => void
  selecting: boolean
  onToggleSelecting: () => void
  className?: string
}

/**
 * Sticky paper toolbar: a clear search field (120 ms debounce stays in the
 * route; the inline clear button and Esc only call `onQueryChange('')`), the
 * sort menu and the select-mode toggle. Phones wrap into two rows (search
 * above sort + select) with no horizontal scroll.
 */
export function ChatsToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  selecting,
  onToggleSelecting,
  className,
}: ChatsToolbarProps) {
  const sortLabel = SORT_LABEL[sort]
  return (
    <div
      data-slot="chats-toolbar"
      role="region"
      aria-label={copy.chats.toolbarLabel}
      className={cn(
        'sticky top-0 z-header min-w-0 shrink-0 rounded-2xl border-2 border-foreground/80 bg-paper p-2.5 shadow-ink sm:p-3',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
        <div className="relative min-w-0 flex-1">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !query) return
              event.preventDefault()
              event.stopPropagation()
              onQueryChange('')
            }}
            placeholder={copy.chats.searchPlaceholder}
            aria-label={copy.chats.searchLabel}
            className="h-11 min-h-11 w-full border-foreground/20 bg-background pr-11 pl-9 text-base md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              aria-label={copy.chats.searchClear}
              className="absolute top-0 right-0 size-11 rounded-lg text-muted-foreground hover:text-foreground"
              onClick={() => onQueryChange('')}
            >
              <XIcon aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`${copy.chats.sortLabel}: ${sortLabel}`}
                  className="min-h-11 shrink-0 gap-1.5 whitespace-normal"
                />
              }
            >
              <ArrowUpDownIcon aria-hidden="true" className="size-4" />
              <span>{sortLabel}</span>
              <ChevronDownIcon aria-hidden="true" className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44">
              <DropdownMenuRadioGroup
                value={sort}
                onValueChange={(value) => {
                  if (SORT_KEYS.includes(value as ChatsSortKey)) {
                    onSortChange(value as ChatsSortKey)
                  }
                }}
              >
                {SORT_KEYS.map((key) => (
                  <DropdownMenuRadioItem key={key} className="min-h-11 sm:min-h-9" value={key}>
                    {SORT_LABEL[key]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant={selecting ? 'default' : 'outline'}
            aria-pressed={selecting}
            className="min-h-11 shrink-0 whitespace-normal"
            onClick={onToggleSelecting}
          >
            {selecting ? copy.chats.selectDone : copy.chats.select}
          </Button>
        </div>
      </div>
    </div>
  )
}

export type ChatsFilterChipsProps = {
  notebooks: readonly Notebook[]
  total: number
  looseCount: number
  folderCounts: ReadonlyMap<string, number>
  activeFilter: ChatsFolderFilter
  onFilterChange: (filter: ChatsFolderFilter) => void
  className?: string
}

function FilterChip({
  label,
  count,
  active,
  accent,
  onSelect,
}: {
  label: string
  count: number
  active: boolean
  accent?: string
  onSelect: () => void
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? 'tab' : 'ghost'}
      title={label}
      aria-pressed={active}
      aria-label={(count === 1 ? copy.chats.filterChipAriaOne : copy.chats.filterChipAria)
        .replace('{label}', label)
        .replace('{count}', String(count))}
      onClick={onSelect}
      className={cn(
        'min-h-11 max-w-56 shrink-0 gap-1.5 rounded-full px-3 font-hand text-sm leading-none font-bold whitespace-nowrap',
        !active &&
          'border-2 border-transparent bg-accent/60 text-foreground hover:bg-accent motion-reduce:transition-none',
      )}
    >
      {accent ? (
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: accent }}
        />
      ) : null}
      <span className="min-w-0 truncate">{label}</span>
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex min-w-5 shrink-0 items-center justify-center rounded-full border px-1.5 py-0.5 font-hand text-[0.7rem] leading-none font-bold tabular-nums',
          active
            ? 'border-foreground/40 bg-paper text-foreground'
            : 'border-foreground/20 bg-background/80 text-muted-foreground',
        )}
      >
        {count}
      </span>
    </Button>
  )
}

/**
 * Highlighter pill chips with exact-filter counts (Sab, Bina folder and one
 * per flattened folder). The active chip wears the paper tab style; on phones
 * the row scrolls horizontally with `scroll-fade-x` and wraps from `sm` up.
 */
export function ChatsFilterChips({
  notebooks,
  total,
  looseCount,
  folderCounts,
  activeFilter,
  onFilterChange,
  className,
}: ChatsFilterChipsProps) {
  return (
    <div
      role="group"
      aria-label={copy.chats.filterLabel}
      data-slot="chats-filter-chips"
      className={cn(
        'scroll-fade-x scrollbar-none -mx-1 flex min-w-0 shrink-0 flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 sm:scroll-fade-none',
        className,
      )}
    >
      <FilterChip
        label={copy.chats.filterAll}
        count={total}
        active={activeFilter === 'all'}
        onSelect={() => onFilterChange('all')}
      />
      <FilterChip
        label={copy.chats.filterNoFolder}
        count={looseCount}
        active={activeFilter === 'none'}
        onSelect={() => onFilterChange('none')}
      />
      {notebooks.map((notebook) => (
        <FilterChip
          key={notebook.id}
          label={notebook.name}
          count={folderCounts.get(notebook.id) ?? 0}
          accent={notebookAccent(notebook.colorIndex)}
          active={activeFilter === notebook.id}
          onSelect={() => onFilterChange(notebook.id)}
        />
      ))}
    </div>
  )
}

export type ChatRowProps = {
  thread: Thread
  /** All folders, used by the shared ⋯ actions menu (move to folder). */
  notebooks: readonly Notebook[]
  notebook?: Notebook | null
  personaName?: string
  /** Display title (pending chats fall back to "Naya chat"). */
  title: string
  now: number
  selecting: boolean
  checked: boolean
  renaming?: boolean
  onToggleSelected: () => void
  onRename: () => void
  onRenameDone: () => void
  className?: string
}

/**
 * One `/chats` row on the shared `Item` grammar: 72 px touch target, pinned
 * sticky marker or folder-colour dot, title (full text in `title`), folder
 * tint chip, character name, relative time and the shared `⋯` actions menu.
 * Select mode swaps the row body for an `aria-pressed` checkbox button with an
 * accent tint + check; rename swaps in the shared `ThreadRenameInput`.
 */
export function ChatRow({
  thread,
  notebooks,
  notebook = null,
  personaName,
  title,
  now,
  selecting,
  checked,
  renaming = false,
  onToggleSelected,
  onRename,
  onRenameDone,
  className,
}: ChatRowProps) {
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef(false)

  useEffect(() => {
    if (renaming || !restoreFocusRef.current) return
    restoreFocusRef.current = false
    menuTriggerRef.current?.focus()
  }, [renaming])

  const handleRenameDone = (outcome: ThreadRenameOutcome) => {
    restoreFocusRef.current = outcome !== 'blurred'
    onRenameDone()
  }

  const accent = notebook ? notebookAccent(notebook.colorIndex) : 'var(--sidebar-primary)'
  const marker = thread.pinned ? (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-sticky text-margin shadow-ink"
    >
      <PinIcon className="size-4" />
    </span>
  ) : (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card"
    >
      <span className="size-3 rounded-full" style={{ backgroundColor: accent }} />
    </span>
  )
  const content = (
    <ItemContent className="min-w-0 gap-1.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <ItemTitle
          title={title}
          className="min-w-0 flex-1 text-[0.95rem] leading-snug font-semibold text-foreground"
        >
          <span className="min-w-0 truncate">{title}</span>
        </ItemTitle>
        {thread.pinned && selecting ? (
          <PinIcon aria-hidden="true" className="size-3.5 shrink-0 text-margin" />
        ) : null}
        {thread.pinned ? (
          <span className="sr-only">{copy.sidebar.thread.pinnedBadge}</span>
        ) : null}
      </div>
      <div
        data-slot="chat-row-meta"
        className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-hand text-xs leading-snug font-bold text-muted-foreground"
      >
        {notebook ? (
          <span
            title={notebook.name}
            className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border border-foreground/10 px-1.5 py-0.5 text-[0.7rem] leading-none font-bold text-foreground"
            style={{ backgroundColor: notebookTint(notebook.colorIndex, 18) }}
          >
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <span className="sr-only">{copy.chats.folderChip}: </span>
            <span className="min-w-0 truncate">{notebook.name}</span>
          </span>
        ) : null}
        {personaName ? (
          <span className="inline-flex max-w-full min-w-0 items-center gap-1" title={personaName}>
            <UserRoundIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="min-w-0 truncate">
              <span className="sr-only">{copy.chats.personaLabel}: </span>
              {personaName}
            </span>
          </span>
        ) : null}
        <span className="whitespace-nowrap tabular-nums">{formatAgo(thread.updatedAt, now)}</span>
      </div>
    </ItemContent>
  )

  return (
    <li
      data-slot="chat-row"
      data-selected={checked ? 'true' : undefined}
      className={cn('min-w-0 [contain-intrinsic-size:auto_72px] [content-visibility:auto]', className)}
    >
      <Item
        variant="outline"
        size="sm"
        className={cn(
          'min-h-18 min-w-0 gap-0 rounded-xl p-0 transition-[background-color,border-color] duration-150 ease-out motion-reduce:transition-none',
          !selecting && 'pointer-fine:hover:bg-sidebar-accent/45',
          checked && 'border-primary/60 bg-accent/60',
        )}
      >
        {renaming ? (
          <div className="flex min-h-18 min-w-0 flex-1 items-center gap-3 px-3.5 py-3">
            {marker}
            <ThreadRenameInput
              threadId={thread.id}
              initialTitle={thread.title}
              onDone={handleRenameDone}
            />
          </div>
        ) : selecting ? (
          <button
            type="button"
            aria-pressed={checked}
            aria-label={copy.chats.selectOne.replace('{title}', title)}
            onClick={onToggleSelected}
            className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-xl px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-[background-color,border-color,color] duration-150 ease-out motion-reduce:transition-none',
                checked
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-background',
              )}
            >
              {checked ? <CheckIcon className="size-4" strokeWidth={3} /> : null}
            </span>
            {content}
          </button>
        ) : (
          <>
            <Link
              to={`/c/${thread.id}`}
              className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-xl px-3.5 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {marker}
              {content}
            </Link>
            <ItemActions className="shrink-0 pr-1.5">
              <ThreadActionsMenu
                thread={thread}
                notebooks={notebooks}
                displayTitle={title}
                onRename={onRename}
                triggerRef={menuTriggerRef}
                triggerClassName="size-11 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
              />
            </ItemActions>
          </>
        )}
      </Item>
    </li>
  )
}

export type ChatsBulkBarProps = {
  count: number
  selectedThreads: readonly Thread[]
  notebooks: readonly Notebook[]
  onMove: (threads: readonly Thread[], folderId: string | null) => void
  onCreateFolder: (threads: readonly Thread[]) => void
  onPin: () => void
  onDelete: () => void
  className?: string
}

/**
 * Sticky floating paper bulk bar above the bottom safe area: selected count
 * plus the existing Folder mein bhej / Pin kar de / Uda de handlers. Phones
 * stack the count above wrapping 44 px action buttons; desktop lays them on
 * one row. Enters with a short fade + 8 px rise (reduced: instant).
 */
export function ChatsBulkBar({
  count,
  selectedThreads,
  notebooks,
  onMove,
  onCreateFolder,
  onPin,
  onDelete,
  className,
}: ChatsBulkBarProps) {
  const { reduced } = useMotionPrefs()
  const empty = count === 0
  return (
    <motion.div
      data-slot="chats-bulk-bar"
      role="region"
      aria-label={copy.chats.bulkLabel}
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0 } : { duration: duration.fast, ease: ease.out }}
      className={cn(
        'sticky bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-composer mx-auto flex w-full min-w-0 shrink-0 flex-col items-stretch gap-2 rounded-2xl border-2 border-foreground/80 bg-paper px-3 py-2.5 shadow-ink sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <span
        data-slot="chats-bulk-count"
        className="inline-flex w-fit max-w-full items-center self-center rounded-full border-2 border-foreground/70 bg-sticky px-2.5 py-1 font-hand text-xs leading-none font-bold text-foreground tabular-nums sm:self-auto"
      >
        {copy.chats.selectedCount.replace('{count}', String(count))}
      </span>
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-2 sm:justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                className="min-h-11 min-w-0 max-w-full gap-1.5 whitespace-normal"
                disabled={empty}
              />
            }
          >
            <FolderInputIcon aria-hidden="true" />
            {copy.chats.bulkMove}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52 max-w-[calc(100vw-2rem)]">
            <MoveToFolderMenu
              threads={selectedThreads}
              notebooks={notebooks}
              onMoved={onMove}
              onCreateFolder={onCreateFolder}
            />
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 min-w-0 max-w-full gap-1.5 whitespace-normal"
          disabled={empty}
          onClick={onPin}
        >
          <PinIcon aria-hidden="true" />
          {copy.chats.bulkPin}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="min-h-11 min-w-0 max-w-full gap-1.5 whitespace-normal"
          disabled={empty}
          onClick={onDelete}
        >
          <Trash2Icon aria-hidden="true" />
          {copy.chats.bulkDelete}
        </Button>
      </div>
    </motion.div>
  )
}

/** Empty library: the active character (NiNi fallback) over the doodle layer + the existing Naya chat CTA. */
export function ChatsNoChatsEmpty({ persona }: { persona?: PersonaConfig | null }) {
  return (
    <EmptyState
      mood="peek"
      persona={persona}
      doodles
      title={copy.chats.emptyTitle}
      description={copy.chats.emptyDescription}
      actions={
        <Link to="/chat" className={buttonVariants({ className: 'min-h-11 px-4' })}>
          <PlusIcon aria-hidden="true" />
          {copy.sidebar.newChat}
        </Link>
      }
    />
  )
}

export type ChatsNoResultsEmptyProps = {
  query: string
  onClearFilters: () => void
  persona?: PersonaConfig | null
}

/** Empty search or filter result: the active character (NiNi fallback) + the existing Filters hata de action. */
export function ChatsNoResultsEmpty({
  query,
  onClearFilters,
  persona,
}: ChatsNoResultsEmptyProps) {
  const q = query.trim()
  return (
    <EmptyState
      mood="peek"
      persona={persona}
      doodles
      title={copy.chats.emptySearchTitle}
      description={q ? copy.chats.emptySearch.replace('{q}', q) : copy.chats.emptyFilter}
      actions={
        <Button type="button" className="min-h-11 px-4" onClick={onClearFilters}>
          {copy.chats.clearFilters}
        </Button>
      }
    />
  )
}
