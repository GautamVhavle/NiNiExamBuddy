// src/lib/notebook-tree.ts, pure helpers for the nested folder tree shared by
// the sidebar, Mera Stash and the Stash pickers (quiz/chat).
import type { Notebook, StudyDoc } from '@/lib/db'

export type NotebookNode = {
  notebook: Notebook
  children: NotebookNode[]
  depth: number
}

function parentIdOf(notebook: Notebook, known: ReadonlySet<string>): string | null {
  const parentId = notebook.parentId ?? null
  if (!parentId || parentId === notebook.id || !known.has(parentId)) return null
  return parentId
}

/**
 * Builds the folder tree from a flat notebook list. Order inside each level is
 * preserved (repos already sort pinned/created). Orphaned parents and cycles are
 * treated as roots so no folder can ever disappear from the UI.
 */
export function buildNotebookTree(notebooks: readonly Notebook[]): NotebookNode[] {
  const known = new Set(notebooks.map((notebook) => notebook.id))
  const children = new Map<string | null, Notebook[]>()
  for (const notebook of notebooks) {
    const parentId = parentIdOf(notebook, known)
    const list = children.get(parentId)
    if (list) list.push(notebook)
    else children.set(parentId, [notebook])
  }

  const visited = new Set<string>()
  const build = (parentId: string | null, depth: number): NotebookNode[] => {
    const nodes: NotebookNode[] = []
    for (const notebook of children.get(parentId) ?? []) {
      if (visited.has(notebook.id)) continue
      visited.add(notebook.id)
      nodes.push({
        notebook,
        depth,
        children: build(notebook.id, depth + 1),
      })
    }
    return nodes
  }

  const roots = build(null, 0)
  for (const notebook of notebooks) {
    if (visited.has(notebook.id)) continue
    visited.add(notebook.id)
    roots.push({
      notebook,
      depth: 0,
      children: build(notebook.id, 1),
    })
  }
  return roots
}

/** Direct child folders of `parentId` (`null` = top level, orphans included). */
export function notebookChildren(
  notebooks: readonly Notebook[],
  parentId: string | null,
): Notebook[] {
  const known = new Set(notebooks.map((notebook) => notebook.id))
  return notebooks.filter((notebook) => parentIdOf(notebook, known) === parentId)
}

/** Root → folder path for breadcrumbs; empty when the id is gone. */
export function notebookPath(notebooks: readonly Notebook[], id: string | null): Notebook[] {
  if (!id) return []
  const byId = new Map(notebooks.map((notebook) => [notebook.id, notebook]))
  const path: Notebook[] = []
  const seen = new Set<string>()
  let cursor: Notebook | undefined = byId.get(id)
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id)
    path.unshift(cursor)
    const parentId = cursor.parentId ?? null
    cursor = parentId ? byId.get(parentId) : undefined
  }
  return path
}

/** All folder ids at or below `id` (including itself). */
export function descendantNotebookIds(
  notebooks: readonly Notebook[],
  id: string | null,
): Set<string> {
  const result = new Set<string>()
  if (!id) return result
  const children = new Map<string | null, Notebook[]>()
  for (const notebook of notebooks) {
    const parentId = notebook.parentId ?? null
    const list = children.get(parentId)
    if (list) list.push(notebook)
    else children.set(parentId, [notebook])
  }
  const queue = [id]
  while (queue.length > 0) {
    const current = queue.shift()
    if (!current || result.has(current)) continue
    result.add(current)
    for (const child of children.get(current) ?? []) queue.push(child.id)
  }
  return result
}

/** Number of docs inside a folder and all of its subfolders. */
export function folderDocCount(
  docs: readonly StudyDoc[],
  notebooks: readonly Notebook[],
  folderId: string,
): number {
  const ids = descendantNotebookIds(notebooks, folderId)
  let count = 0
  for (const doc of docs) {
    if (doc.notebookId && ids.has(doc.notebookId)) count += 1
  }
  return count
}
