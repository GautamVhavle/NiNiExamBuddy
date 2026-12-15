// src/lib/studio-tree.ts, pure folder-tree helpers for Games, Cheat sheets and
// Visualisations. Mirrors notebook-tree but works on StudioFolder rows.
import type { StudioFolder } from '@/lib/db'

export type StudioNode = {
  folder: StudioFolder
  children: StudioNode[]
  depth: number
}

function parentIdOf(folder: StudioFolder, known: ReadonlySet<string>): string | null {
  const parentId = folder.parentId ?? null
  if (!parentId || parentId === folder.id || !known.has(parentId)) return null
  return parentId
}

export function buildStudioTree(folders: readonly StudioFolder[]): StudioNode[] {
  const known = new Set(folders.map((folder) => folder.id))
  const children = new Map<string | null, StudioFolder[]>()
  for (const folder of folders) {
    const parentId = parentIdOf(folder, known)
    const list = children.get(parentId)
    if (list) list.push(folder)
    else children.set(parentId, [folder])
  }

  const visited = new Set<string>()
  const build = (parentId: string | null, depth: number): StudioNode[] => {
    const nodes: StudioNode[] = []
    for (const folder of children.get(parentId) ?? []) {
      if (visited.has(folder.id)) continue
      visited.add(folder.id)
      nodes.push({
        folder,
        depth,
        children: build(folder.id, depth + 1),
      })
    }
    return nodes
  }

  const roots = build(null, 0)
  for (const folder of folders) {
    if (visited.has(folder.id)) continue
    visited.add(folder.id)
    roots.push({
      folder,
      depth: 0,
      children: build(folder.id, 1),
    })
  }
  return roots
}

export function studioChildren(
  folders: readonly StudioFolder[],
  parentId: string | null,
): StudioFolder[] {
  const known = new Set(folders.map((folder) => folder.id))
  return folders.filter((folder) => parentIdOf(folder, known) === parentId)
}

export function studioPath(
  folders: readonly StudioFolder[],
  id: string | null,
): StudioFolder[] {
  if (!id) return []
  const byId = new Map(folders.map((folder) => [folder.id, folder]))
  const path: StudioFolder[] = []
  const seen = new Set<string>()
  let cursor: StudioFolder | undefined = byId.get(id)
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id)
    path.unshift(cursor)
    const parentId = cursor.parentId ?? null
    cursor = parentId ? byId.get(parentId) : undefined
  }
  return path
}

export function descendantStudioFolderIds(
  folders: readonly StudioFolder[],
  id: string | null,
): Set<string> {
  const result = new Set<string>()
  if (!id) return result
  const children = new Map<string | null, StudioFolder[]>()
  for (const folder of folders) {
    const parentId = folder.parentId ?? null
    const list = children.get(parentId)
    if (list) list.push(folder)
    else children.set(parentId, [folder])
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
