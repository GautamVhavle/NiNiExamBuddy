// src/features/chats/AllChatsRoute.tsx, `/chats`: every chat with search,
// folder filter chips, sort, day buckets, selection mode with bulk move / pin
// / delete (one undo toast), and the same ⋯ actions menu as the sidebar.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowUpDownIcon,
  CheckIcon,
  ChevronDownIcon,
  FolderInputIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from 'lucide-react'
import { toast } from 'sonner'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { stripEmDashes } from '@shared/text'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Item, ItemActions } from '@/components/ui/item'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import { cn } from 'cn'
import { db, useLive } from '@/lib/db'
import type { Notebook, Thread } from '@/lib/db'
import { buildNotebookTree } from '@/lib/notebook-tree'
import { notebookAccent, notebookTint } from '@/lib/notebook-style'
import { useNotebooksState } from '@/lib/repos/notebooks'
import { useCustomPersonas } from '@/lib/repos/personas'
import { sortThreads, updateThread } from '@/lib/repos/threads'
import { MoveToFolderMenu } from '@/features/shell/MoveToFolderMenu'
import { useMoveToFolder } from '@/features/shell/use-move-to-folder'
import { LOOSE_BUCKETS, looseBucket, startOfLocalDay } from '@/features/shell/sidebar-sections'
import type { LooseBucket } from '@/features/shell/sidebar-sections'
import { deleteThreadsWithUndo } from '@/features/shell/thread-delete'
import { ThreadActionsMenu } from '@/features/shell/ThreadActionsMenu'
import { ThreadRenameInput } from '@/features/shell/ThreadRenameInput'

type SortKey = 'newest' | 'oldest' | 'name'
type FolderFilter = 'all' | 'none' | (string & {})

const SORT_KEYS: readonly SortKey[] = ['newest', 'oldest', 'name']

const displayTitle = (thread: Thread): string =>
  stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending

const formatAgo = (timestamp: number, now: number): string => {
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60_000)
  if (minutes < 1) return copy.chats.ago.now
  if (minutes < 60) return copy.chats.ago.minutes.replace('{count}', String(minutes))
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return copy.chats.ago.hours.replace('{count}', String(hours))
  const days = Math.floor(hours / 24)
  if (days < 7) return copy.chats.ago.days.replace('{count}', String(days))
  if (days < 30) return copy.chats.ago.weeks.replace('{count}', String(Math.floor(days / 7)))
  if (days < 365) return copy.chats.ago.months.replace('{count}', String(Math.floor(days / 30)))
  return copy.chats.ago.years.replace('{count}', String(Math.floor(days / 365)))
}

const flattenNotebooks = (notebooks: readonly Notebook[]): Notebook[] => {
  const out: Notebook[] = []
  const walk = (nodes: ReturnType<typeof buildNotebookTree>) => {
    for (const node of nodes) {
      out.push(node.notebook)
      walk(node.children)
    }
  }
  walk(buildNotebookTree(notebooks))
  return out
}

type ChatGroup = { key: string; label: string; threads: Thread[] }

export default function AllChatsRoute() {
  const threads = useLive<Thread[] | undefined>(
    async () =>
      (await db.threads.toArray())
        .filter((thread) => thread.deletedAt === undefined)
        .sort(sortThreads),
    [],
    undefined,
  )
  const notebooksState = useNotebooksState()
  const customPersonas = useCustomPersonas()
  const move = useMoveToFolder()

  const loading = threads === undefined
  const allThreads = useMemo(() => threads ?? [], [threads])
  const notebooks = useMemo(() => notebooksState ?? [], [notebooksState])
  const notebookMap = useMemo(
    () => new Map(notebooks.map((notebook) => [notebook.id, notebook])),
    [notebooks],
  )
  const personaNames = useMemo(() => {
    const names = new Map<string, string>()
    for (const persona of BUILT_IN_PERSONAS) names.set(persona.id, persona.name)
    for (const persona of customPersonas) names.set(persona.id, persona.name)
    return names
  }, [customPersonas])
  const folderList = useMemo(() => flattenNotebooks(notebooks), [notebooks])

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filter, setFilter] = useState<FolderFilter>('all')
  const [sort, setSort] = useState<SortKey>('newest')
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [todayStart, setTodayStart] = useState(() => startOfLocalDay(Date.now()))
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 120)
    return () => window.clearTimeout(timer)
  }, [query])

  // Long-lived tab: keep "Aaj" buckets and relative times fresh.
  useEffect(() => {
    const refresh = () => {
      setTodayStart(startOfLocalDay(Date.now()))
      setNow(Date.now())
    }
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  // A selected chat that disappeared (deleted elsewhere, undo, import) leaves the set.
  useEffect(() => {
    if (selected.size === 0) return
    const live = new Set(allThreads.map((thread) => thread.id))
    setSelected((current) => {
      let changed = false
      const next = new Set<string>()
      for (const id of current) {
        if (live.has(id)) next.add(id)
        else changed = true
      }
      return changed ? next : current
    })
  }, [allThreads, selected.size])

  const activeFilter: FolderFilter =
    filter === 'all' || filter === 'none' || notebookMap.has(filter) ? filter : 'all'

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    return allThreads.filter((thread) => {
      if (q && !displayTitle(thread).toLowerCase().includes(q)) return false
      const folderId = thread.notebookId ?? null
      if (activeFilter === 'none') return folderId === null || !notebookMap.has(folderId)
      if (activeFilter !== 'all') return folderId === activeFilter
      return true
    })
  }, [allThreads, debouncedQuery, activeFilter, notebookMap])

  const sorted = useMemo(() => {
    const list = [...filtered]
    if (sort === 'name') {
      list.sort((a, b) =>
        displayTitle(a).localeCompare(displayTitle(b), 'en', { sensitivity: 'base' }),
      )
    } else if (sort === 'oldest') {
      list.sort((a, b) => a.updatedAt - b.updatedAt || a.createdAt - b.createdAt)
    } else {
      list.sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt)
    }
    return list
  }, [filtered, sort])

  const groups = useMemo<ChatGroup[]>(() => {
    if (sort === 'name') return [{ key: 'all', label: '', threads: sorted }]
    const buckets = new Map<LooseBucket, Thread[]>()
    for (const thread of sorted) {
      const bucket = looseBucket(thread.updatedAt, todayStart)
      const list = buckets.get(bucket)
      if (list) list.push(thread)
      else buckets.set(bucket, [thread])
    }
    const order = sort === 'oldest' ? [...LOOSE_BUCKETS].reverse() : LOOSE_BUCKETS
    return order
      .filter((bucket) => (buckets.get(bucket)?.length ?? 0) > 0)
      .map((bucket) => ({
        key: bucket,
        label: copy.sidebar.timeBuckets[bucket],
        threads: buckets.get(bucket) ?? [],
      }))
  }, [sorted, sort, todayStart])

  const selectedThreads = useMemo(
    () => allThreads.filter((thread) => selected.has(thread.id)),
    [allThreads, selected],
  )

  const clearFilters = () => {
    setQuery('')
    setFilter('all')
  }

  const toggleSelecting = () => {
    setRenamingId(null)
    setSelecting((value) => {
      if (value) setSelected(new Set())
      return !value
    })
  }

  const toggleSelected = useCallback((threadId: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(threadId)) next.delete(threadId)
      else next.add(threadId)
      return next
    })
  }, [])

  const bulkPin = () => {
    const targets = selectedThreads.filter((thread) => !thread.pinned)
    if (targets.length === 0) return
    void Promise.all(
      targets.map((thread) => updateThread(thread.id, { pinned: true, updatedAt: thread.updatedAt })),
    ).then(() => {
      const message =
        targets.length === 1
          ? copy.chats.bulkPinnedOne
          : copy.chats.bulkPinned.replace('{count}', String(targets.length))
      toast(message)
      setSelected(new Set())
    })
  }

  const bulkDelete = () => {
    if (selectedThreads.length === 0) return
    void deleteThreadsWithUndo(selectedThreads).then((deleted) => {
      if (deleted === 0) return
      setSelected(new Set())
      setSelecting(false)
    })
  }

  const sortLabel =
    sort === 'newest'
      ? copy.chats.sortNewest
      : sort === 'oldest'
        ? copy.chats.sortOldest
        : copy.chats.sortName

  return (
    <>
      <PageShell
        title={copy.chats.title}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
      >
        <div data-slot="all-chats" className="flex min-w-0 flex-col gap-4">
          <p className="min-w-0 text-sm text-muted-foreground">
            {copy.chats.subtitle.replace('{count}', String(allThreads.length))}
          </p>

          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-56">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={copy.chats.searchPlaceholder}
                  aria-label={copy.chats.searchLabel}
                  className="min-h-11 w-full pl-9 text-base md:text-sm"
                />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`${copy.chats.sortLabel}: ${sortLabel}`}
                      className="min-h-11 shrink-0 gap-1.5"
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
                      if (SORT_KEYS.includes(value as SortKey)) setSort(value as SortKey)
                    }}
                  >
                    <DropdownMenuRadioItem className="min-h-11 sm:min-h-9" value="newest">
                      {copy.chats.sortNewest}
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem className="min-h-11 sm:min-h-9" value="oldest">
                      {copy.chats.sortOldest}
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem className="min-h-11 sm:min-h-9" value="name">
                      {copy.chats.sortName}
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                type="button"
                variant={selecting ? 'default' : 'outline'}
                className="min-h-11 shrink-0"
                aria-pressed={selecting}
                onClick={toggleSelecting}
              >
                {selecting ? copy.chats.selectDone : copy.chats.select}
              </Button>
            </div>

            {folderList.length > 0 ? (
              <div
                role="group"
                aria-label={copy.chats.filterLabel}
                className="flex min-w-0 flex-wrap items-center gap-1.5"
              >
                <Button
                  type="button"
                  size="sm"
                  variant={activeFilter === 'all' ? 'default' : 'outline'}
                  aria-pressed={activeFilter === 'all'}
                  className="min-h-11 rounded-full px-3 md:pointer-fine:min-h-9"
                  onClick={() => setFilter('all')}
                >
                  {copy.chats.filterAll}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activeFilter === 'none' ? 'default' : 'outline'}
                  aria-pressed={activeFilter === 'none'}
                  className="min-h-11 rounded-full px-3 md:pointer-fine:min-h-9"
                  onClick={() => setFilter('none')}
                >
                  {copy.chats.filterNoFolder}
                </Button>
                {folderList.map((notebook) => (
                  <Button
                    key={notebook.id}
                    type="button"
                    size="sm"
                    variant={activeFilter === notebook.id ? 'default' : 'outline'}
                    aria-pressed={activeFilter === notebook.id}
                    className="min-h-11 max-w-full rounded-full px-3 md:pointer-fine:min-h-9"
                    onClick={() => setFilter(notebook.id)}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: notebookAccent(notebook.colorIndex) }}
                    />
                    <span className="min-w-0 truncate">{notebook.name}</span>
                  </Button>
                ))}
              </div>
            ) : null}
          </div>

          {loading ? (
            <div className="flex min-w-0 flex-col gap-2" aria-busy="true">
              {[0, 1, 2, 3, 4].map((row) => (
                <Skeleton key={row} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : allThreads.length === 0 ? (
            <EmptyState
              mood="idle"
              title={copy.chats.emptyTitle}
              description={copy.chats.emptyDescription}
              actions={
                <Link to="/chat" className={buttonVariants({ className: 'min-h-11 px-4' })}>
                  <PlusIcon aria-hidden="true" />
                  {copy.sidebar.newChat}
                </Link>
              }
            />
          ) : sorted.length === 0 ? (
            <EmptyState
              title={copy.chats.emptySearchTitle}
              description={
                debouncedQuery.trim()
                  ? copy.chats.emptySearch.replace('{q}', debouncedQuery.trim())
                  : copy.chats.emptyFilter
              }
              actions={
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={clearFilters}
                >
                  {copy.chats.clearFilters}
                </Button>
              }
            />
          ) : (
            <div
              data-slot="chats-list"
              aria-label={copy.chats.listLabel}
              className="flex min-w-0 flex-col gap-5"
            >
              {groups.map((group) => (
                <section key={group.key} data-bucket={group.key} className="flex min-w-0 flex-col gap-2">
                  {group.label ? (
                    <h2 className="font-hand text-sm font-bold tracking-wide text-muted-foreground">
                      {group.label}
                    </h2>
                  ) : null}
                  <ul className="flex min-w-0 list-none flex-col gap-1.5 p-0">
                    {group.threads.map((thread) => {
                      const title = displayTitle(thread)
                      const notebook = thread.notebookId
                        ? notebookMap.get(thread.notebookId)
                        : undefined
                      const accent = notebook
                        ? notebookAccent(notebook.colorIndex)
                        : 'var(--sidebar-primary)'
                      const personaName = personaNames.get(thread.personaId)
                      const checked = selected.has(thread.id)
                      const meta = (
                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          {notebook ? (
                            <span
                              className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.7rem] font-medium text-foreground"
                              style={{ backgroundColor: notebookTint(notebook.colorIndex, 18) }}
                            >
                              <span
                                aria-hidden="true"
                                className="size-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: accent }}
                              />
                              <span className="min-w-0 truncate">{notebook.name}</span>
                            </span>
                          ) : null}
                          {personaName ? (
                            <span className="min-w-0 truncate">
                              <span className="sr-only">{copy.chats.personaLabel}: </span>
                              {personaName}
                            </span>
                          ) : null}
                          <span className="whitespace-nowrap">{formatAgo(thread.updatedAt, now)}</span>
                        </span>
                      )
                      return (
                        <li
                          key={thread.id}
                          data-slot="chat-row"
                          data-selected={checked ? 'true' : undefined}
                          className="min-w-0 [contain-intrinsic-size:auto_64px] [content-visibility:auto]"
                        >
                          <Item
                            variant="outline"
                            size="sm"
                            className={cn(
                              'min-h-16 min-w-0 gap-0 rounded-xl p-0 transition-colors',
                              !selecting && 'hover:bg-sidebar-accent/45',
                              checked && 'border-primary/60 bg-sidebar-accent/60',
                            )}
                          >
                            {selecting ? (
                              <button
                                type="button"
                                aria-pressed={checked}
                                aria-label={copy.chats.selectOne.replace('{title}', title)}
                                onClick={() => toggleSelected(thread.id)}
                                className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'flex size-5 shrink-0 items-center justify-center rounded-md border',
                                    checked
                                      ? 'border-primary bg-primary text-primary-foreground'
                                      : 'border-input bg-background',
                                  )}
                                >
                                  {checked ? <CheckIcon className="size-3.5" /> : null}
                                </span>
                                <span className="flex min-w-0 flex-1 flex-col gap-1">
                                  <span className="min-w-0 truncate text-sm font-medium text-foreground">
                                    {title}
                                  </span>
                                  {meta}
                                </span>
                              </button>
                            ) : renamingId === thread.id ? (
                              <div className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-3 py-2">
                                {thread.pinned ? (
                                  <PinIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-margin"
                                  />
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: accent }}
                                  />
                                )}
                                <ThreadRenameInput
                                  threadId={thread.id}
                                  initialTitle={thread.title}
                                  onDone={() => setRenamingId(null)}
                                />
                              </div>
                            ) : (
                              <>
                                <Link
                                  to={`/c/${thread.id}`}
                                  className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {thread.pinned ? (
                                    <PinIcon
                                      aria-hidden="true"
                                      className="size-4 shrink-0 text-margin"
                                    />
                                  ) : (
                                    <span
                                      aria-hidden="true"
                                      className="size-2.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: accent }}
                                    />
                                  )}
                                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="min-w-0 truncate text-sm font-medium text-foreground">
                                      {title}
                                    </span>
                                    {meta}
                                  </span>
                                </Link>
                                <ItemActions className="shrink-0 pr-1">
                                  <ThreadActionsMenu
                                    thread={thread}
                                    notebooks={notebooks}
                                    displayTitle={title}
                                    onRename={() => setRenamingId(thread.id)}
                                    triggerClassName="size-11 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
                                  />
                                </ItemActions>
                              </>
                            )}
                          </Item>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {selecting ? (
            <div
              data-slot="chats-bulk-bar"
              role="region"
              aria-label={copy.chats.bulkLabel}
              className="sticky bottom-2 z-composer mx-auto flex min-w-0 flex-wrap items-center justify-center gap-2 rounded-2xl border border-border bg-popover/95 px-3 py-2 shadow-soft"
            >
              <span className="px-1 text-sm font-medium tabular-nums text-foreground">
                {copy.chats.selectedCount.replace('{count}', String(selectedThreads.length))}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-11 gap-1.5"
                      disabled={selectedThreads.length === 0}
                    />
                  }
                >
                  <FolderInputIcon aria-hidden="true" />
                  {copy.chats.bulkMove}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <MoveToFolderMenu
                    threads={selectedThreads}
                    notebooks={notebooks}
                    onMoved={(targets, folderId) => void move.moveThreads(targets, folderId)}
                    onCreateFolder={move.createFolderFor}
                  />
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 gap-1.5"
                disabled={selectedThreads.length === 0}
                onClick={bulkPin}
              >
                <PinIcon aria-hidden="true" />
                {copy.chats.bulkPin}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="min-h-11 gap-1.5"
                disabled={selectedThreads.length === 0}
                onClick={bulkDelete}
              >
                <Trash2Icon aria-hidden="true" />
                {copy.chats.bulkDelete}
              </Button>
            </div>
          ) : null}
        </div>
      </PageShell>
      {move.dialog}
    </>
  )
}
