// src/features/shell/sidebar-sections.ts, pure section builders shared by the
// sidebar (Pinned · Folders · Recent) and the /chats page (day buckets + counts).
import type { Thread } from '@/lib/db'
import type { NotebookNode } from '@/lib/notebook-tree'

export type LooseBucket = 'today' | 'yesterday' | 'week' | 'older'

export const LOOSE_BUCKETS: readonly LooseBucket[] = ['today', 'yesterday', 'week', 'older']

/** Sidebar Recent shows this many rows before linking to /chats. */
export const RECENT_LIMIT = 30

export const startOfLocalDay = (ms: number): number => {
  const date = new Date(ms)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

const localDaysAgo = (todayStart: number, days: number): number => {
  const date = new Date(todayStart)
  date.setDate(date.getDate() - days)
  return date.getTime()
}

/** Local-day buckets: Aaj, Kal, last 7 days (Is hafte), Pehle. */
export const looseBucket = (updatedAt: number, todayStart: number): LooseBucket => {
  if (updatedAt >= todayStart) return 'today'
  if (updatedAt >= localDaysAgo(todayStart, 1)) return 'yesterday'
  if (updatedAt >= localDaysAgo(todayStart, 8)) return 'week'
  return 'older'
}

export type SidebarSections = {
  /** Pinned chats, newest first. */
  pinned: Thread[]
  /** Every chat filed in each existing folder (pinned included, so counts stay truthful). */
  folderThreads: Map<string, Thread[]>
  /** Every non-pinned chat, in or out of a folder, newest updatedAt first. */
  recent: Thread[]
}

const byNewest = (a: Thread, b: Thread): number =>
  b.updatedAt - a.updatedAt || b.createdAt - a.createdAt

const byPinnedThenNewest = (a: Thread, b: Thread): number =>
  Number(b.pinned) - Number(a.pinned) || byNewest(a, b)

/**
 * Splits live threads into the sidebar's three sections. Pinned chats appear
 * only in `pinned` (never repeated in `recent`); folder membership is read
 * from `notebookIds` so a dangling folder reference can never hide a chat
 * (it simply falls into `recent` with no folder colour).
 */
export function buildSidebarSections(
  threads: readonly Thread[],
  notebookIds: ReadonlySet<string>,
  notebooksLoaded: boolean,
): SidebarSections {
  const pinned: Thread[] = []
  const recent: Thread[] = []
  const folderThreads = new Map<string, Thread[]>()

  for (const thread of threads) {
    if (thread.pinned) pinned.push(thread)
    else recent.push(thread)
    const folderId = thread.notebookId
    if (folderId === null) continue
    if (!notebookIds.has(folderId)) {
      // While notebooks are still loading the thread stays visible in Recent
      // either way; once loaded, a dangling reference is simply folderless.
      void notebooksLoaded
      continue
    }
    const list = folderThreads.get(folderId)
    if (list) list.push(thread)
    else folderThreads.set(folderId, [thread])
  }

  pinned.sort(byNewest)
  recent.sort(byNewest)
  for (const list of folderThreads.values()) list.sort(byPinnedThenNewest)

  return { pinned, folderThreads, recent }
}

/**
 * Folders whose chats are currently visible inline in the sidebar: the folder
 * is expanded and so is every ancestor. Chats in these folders are shown in
 * their folder, so Recent leaves them out (no chat appears twice).
 */
export function visibleFolderIds(
  tree: readonly NotebookNode[],
  expandedFolders: Readonly<Record<string, boolean>>,
): Set<string> {
  const visible = new Set<string>()
  const walk = (nodes: readonly NotebookNode[], parentOpen: boolean) => {
    for (const node of nodes) {
      const open = parentOpen && expandedFolders[node.notebook.id] === true
      if (open) visible.add(node.notebook.id)
      walk(node.children, open)
    }
  }
  walk(tree, true)
  return visible
}
