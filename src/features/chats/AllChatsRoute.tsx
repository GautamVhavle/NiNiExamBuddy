// src/features/chats/AllChatsRoute.tsx, `/chats`: every chat with search,
// folder filter chips, sort, day buckets, selection mode with bulk move / pin
// / delete (one undo toast), and the same ⋯ actions menu as the sidebar.
// Presentation lives in ChatsParts: sticky paper toolbar, highlighter chips,
// 72 px rows, sticky bulk bar and doodle-backed empty states.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { stripEmDashes } from '@shared/text'
import { PageShell } from '@/components/layout/PageShell'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import { db, useLive } from '@/lib/db'
import type { Notebook, Thread } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { buildNotebookTree } from '@/lib/notebook-tree'
import { useNotebooksState } from '@/lib/repos/notebooks'
import { useCustomPersonas } from '@/lib/repos/personas'
import { sortThreads, updateThread } from '@/lib/repos/threads'
import { useActivePersona } from '@/features/personas/usePersonas'
import { useMoveToFolder } from '@/features/shell/use-move-to-folder'
import { LOOSE_BUCKETS, looseBucket, startOfLocalDay } from '@/features/shell/sidebar-sections'
import type { LooseBucket } from '@/features/shell/sidebar-sections'
import { deleteThreadsWithUndo } from '@/features/shell/thread-delete'
import {
  ChatRow,
  ChatsBulkBar,
  ChatsFilterChips,
  ChatsNoChatsEmpty,
  ChatsNoResultsEmpty,
  ChatsToolbar,
} from './ChatsParts'
import type { ChatsFolderFilter, ChatsSortKey } from './ChatsParts'

const displayTitle = (thread: Thread): string =>
  stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending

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
  const activePersona = useActivePersona()
  const move = useMoveToFolder()
  const { reduced } = useMotionPrefs()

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

  // Exact-filter counts for the folder chips: every thread lands either in its
  // own folder or in Bina folder (missing/deleted notebook included), matching
  // the route's filter predicates.
  const chatCounts = useMemo(() => {
    const byFolder = new Map<string, number>()
    let loose = 0
    for (const thread of allThreads) {
      const folderId = thread.notebookId ?? null
      if (folderId === null || !notebookMap.has(folderId)) {
        loose += 1
        continue
      }
      byFolder.set(folderId, (byFolder.get(folderId) ?? 0) + 1)
    }
    return { byFolder, loose }
  }, [allThreads, notebookMap])

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filter, setFilter] = useState<ChatsFolderFilter>('all')
  const [sort, setSort] = useState<ChatsSortKey>('newest')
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

  const activeFilter: ChatsFolderFilter =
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

  const listKey = `${sort}|${activeFilter}|${debouncedQuery}`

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

          <ChatsToolbar
            query={query}
            onQueryChange={setQuery}
            sort={sort}
            onSortChange={setSort}
            selecting={selecting}
            onToggleSelecting={toggleSelecting}
          />

          {folderList.length > 0 ? (
            <ChatsFilterChips
              notebooks={folderList}
              total={allThreads.length}
              looseCount={chatCounts.loose}
              folderCounts={chatCounts.byFolder}
              activeFilter={activeFilter}
              onFilterChange={setFilter}
            />
          ) : null}

          {loading ? (
            <div className="flex min-w-0 flex-col gap-2" aria-busy="true">
              {[0, 1, 2, 3, 4].map((row) => (
                <Skeleton key={row} className="h-18 w-full rounded-xl" />
              ))}
            </div>
          ) : allThreads.length === 0 ? (
            <ChatsNoChatsEmpty persona={activePersona} />
          ) : sorted.length === 0 ? (
            <ChatsNoResultsEmpty
              query={debouncedQuery}
              onClearFilters={clearFilters}
              persona={activePersona}
            />
          ) : (
            <motion.div
              key={listKey}
              data-slot="chats-list"
              aria-label={copy.chats.listLabel}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={
                reduced ? { duration: 0 } : { duration: duration.fast, ease: ease.out }
              }
              className="flex min-w-0 flex-col gap-5"
            >
              {groups.map((group) => (
                <section
                  key={group.key}
                  data-bucket={group.key}
                  className="flex min-w-0 flex-col gap-2"
                >
                  {group.label ? (
                    <h2 className="font-hand text-sm font-bold tracking-wide text-muted-foreground">
                      {group.label}
                    </h2>
                  ) : null}
                  <ul className="flex min-w-0 list-none flex-col gap-2 p-0">
                    {group.threads.map((thread) => (
                      <ChatRow
                        key={thread.id}
                        thread={thread}
                        notebooks={notebooks}
                        notebook={
                          thread.notebookId
                            ? (notebookMap.get(thread.notebookId) ?? null)
                            : null
                        }
                        personaName={personaNames.get(thread.personaId)}
                        title={displayTitle(thread)}
                        now={now}
                        selecting={selecting}
                        checked={selected.has(thread.id)}
                        renaming={renamingId === thread.id}
                        onToggleSelected={() => toggleSelected(thread.id)}
                        onRename={() => setRenamingId(thread.id)}
                        onRenameDone={() => setRenamingId(null)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </motion.div>
          )}

          {selecting ? (
            <ChatsBulkBar
              count={selectedThreads.length}
              selectedThreads={selectedThreads}
              notebooks={notebooks}
              onMove={(targets, folderId) => void move.moveThreads(targets, folderId)}
              onCreateFolder={move.createFolderFor}
              onPin={bulkPin}
              onDelete={bulkDelete}
            />
          ) : null}
        </div>
      </PageShell>
      {move.dialog}
    </>
  )
}
