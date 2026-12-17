// src/lib/repos/studio.ts, local-first repositories for Games, Cheat sheets and
// Visualisations: item CRUD plus shared folder hierarchy per studio kind.
import { nanoid } from 'nanoid'
import { copy } from '@/copy'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  StudioFolder,
  StudioKind,
  VisualRecord,
} from '@/lib/db'
import { isKnownNotebookIconId } from '@/components/brand/NotebookIcon'
import { normalizeNotebookColor } from '@/lib/notebook-style'

export type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  StudioFolder,
  StudioKind,
  VisualRecord,
}

const NAME_MAX = 30
const EMPTY_FOLDERS: StudioFolder[] = []
const EMPTY_GAMES: GameRecord[] = []
const EMPTY_CHEATSHEETS: CheatSheetRecord[] = []
const EMPTY_VISUALS: VisualRecord[] = []
const EMPTY_FLASHCARDS: FlashcardDeckRecord[] = []

const sortFolders = (a: StudioFolder, b: StudioFolder): number =>
  a.createdAt - b.createdAt || a.name.localeCompare(b.name)

const newestUpdated = <T extends { updatedAt: number; createdAt: number }>(rows: T[]): T[] =>
  rows.sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt)

function isDescendant(
  folders: readonly StudioFolder[],
  ancestorId: string,
  candidateId: string,
): boolean {
  const byId = new Map(folders.map((folder) => [folder.id, folder]))
  let cursor: StudioFolder | undefined = byId.get(candidateId)
  const seen = new Set<string>()
  while (cursor && !seen.has(cursor.id)) {
    if (cursor.id === ancestorId) return true
    seen.add(cursor.id)
    const parentId = cursor.parentId ?? null
    cursor = parentId ? byId.get(parentId) : undefined
  }
  return false
}

export type CreateStudioFolderInit = Partial<StudioFolder> & { id?: string }

export async function createStudioFolder(
  kind: StudioKind,
  init: CreateStudioFolderInit = {},
): Promise<StudioFolder> {
  const now = Date.now()
  const id = init.id ?? nanoid()
  let parentId: string | null = null
  if (init.parentId && init.parentId !== id) {
    const parent = await getStudioFolder(init.parentId)
    if (parent && parent.kind === kind) parentId = parent.id
  }
  const folder: StudioFolder = {
    id,
    kind,
    parentId,
    name: init.name?.trim().slice(0, NAME_MAX) || copy.studio.defaultFolderName,
    emoji: init.emoji ?? '📁',
    colorIndex: normalizeNotebookColor(init.colorIndex ?? 0),
    createdAt: init.createdAt ?? now,
    updatedAt: init.updatedAt ?? now,
  }
  if (init.icon !== undefined && isKnownNotebookIconId(init.icon)) folder.icon = init.icon
  await persist(() => db.studioFolders.put(folder))
  return folder
}

export async function updateStudioFolder(
  id: string,
  patch: Partial<Omit<StudioFolder, 'id' | 'kind'>>,
): Promise<StudioFolder | null> {
  return withStorage<StudioFolder | null>(async () => {
    return db.transaction('rw', db.studioFolders, async (): Promise<StudioFolder | null> => {
      const existing = await db.studioFolders.get(id)
      if (!existing) return null
      const next: StudioFolder = {
        ...existing,
        ...patch,
        id,
        kind: existing.kind,
        updatedAt: patch.updatedAt ?? Date.now(),
      }
      if (patch.name !== undefined) {
        next.name = patch.name.trim().slice(0, NAME_MAX) || existing.name
      }
      if ('icon' in patch && patch.icon === undefined) delete next.icon
      if ('parentId' in patch) {
        const parentId = patch.parentId ?? null
        if (!parentId) {
          next.parentId = null
        } else if (parentId !== id) {
          const all = await db.studioFolders.where('kind').equals(existing.kind).toArray()
          if (!isDescendant(all, id, parentId)) next.parentId = parentId
        }
      }
      await db.studioFolders.put(next)
      return next
    })
  }, null)
}

export async function getStudioFolder(id: string): Promise<StudioFolder | null> {
  return withStorage<StudioFolder | null>(
    async () => (await db.studioFolders.get(id)) ?? null,
    null,
  )
}

export async function listStudioFolders(kind: StudioKind): Promise<StudioFolder[]> {
  return withStorage(async () => {
    const folders = await db.studioFolders.where('kind').equals(kind).toArray()
    return folders.sort(sortFolders)
  }, [])
}

export function useStudioFoldersState(
  kind: StudioKind,
): StudioFolder[] | undefined {
  return useLive<StudioFolder[] | undefined>(
    async () => {
      const folders = await db.studioFolders.where('kind').equals(kind).toArray()
      return folders.sort(sortFolders)
    },
    [kind],
    undefined,
  )
}

export function useStudioFolders(kind: StudioKind): StudioFolder[] {
  return useStudioFoldersState(kind) ?? EMPTY_FOLDERS
}

/**
 * Deletes a folder, promotes direct child folders one level up and moves items
 * in this folder to its parent (or root) so nothing gets orphaned.
 */
export async function deleteStudioFolder(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await getStudioFolder(id)
    if (!existing) return false
    const parentId = existing.parentId ?? null
    const table =
      existing.kind === 'game'
        ? db.games
        : existing.kind === 'cheatsheet'
          ? db.cheatsheets
          : existing.kind === 'visual'
            ? db.visuals
            : db.flashcards
    return db.transaction('rw', [db.studioFolders, table], async (): Promise<boolean> => {
      const children = await db.studioFolders.where('parentId').equals(id).toArray()
      if (children.length > 0) {
        await db.studioFolders.bulkPut(
          children.map((child) => ({
            ...child,
            parentId,
            updatedAt: Date.now(),
          })),
        )
      }
      if (existing.kind === 'game') {
        await db.games.where('folderId').equals(id).modify({ folderId: parentId })
      } else if (existing.kind === 'cheatsheet') {
        await db.cheatsheets.where('folderId').equals(id).modify({ folderId: parentId })
      } else if (existing.kind === 'visual') {
        await db.visuals.where('folderId').equals(id).modify({ folderId: parentId })
      } else {
        await db.flashcards.where('folderId').equals(id).modify({ folderId: parentId })
      }
      await db.studioFolders.delete(id)
      return true
    })
  }, false)
}

// ---------------------------------------------------------------------------
// Games
// ---------------------------------------------------------------------------

export async function saveGame(game: GameRecord): Promise<boolean> {
  return persist(() => db.games.put(game))
}

export async function getGame(id: string): Promise<GameRecord | null> {
  return withStorage<GameRecord | null>(async () => (await db.games.get(id)) ?? null, null)
}

export async function listGames(): Promise<GameRecord[]> {
  return withStorage(async () => newestUpdated(await db.games.toArray()), [])
}

export function useGamesState(): GameRecord[] | undefined {
  return useLive<GameRecord[] | undefined>(
    async () => newestUpdated(await db.games.toArray()),
    [],
    undefined,
  )
}

export function useGames(): GameRecord[] {
  return useGamesState() ?? EMPTY_GAMES
}

export async function updateGame(
  id: string,
  patch: Partial<Omit<GameRecord, 'id'>>,
): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.games.get(id)
    if (!existing) return false
    await db.games.put({ ...existing, ...patch, id })
    return true
  }, false)
}

export async function deleteGame(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.games.get(id)
    if (!existing) return false
    await db.games.delete(id)
    return true
  }, false)
}

// ---------------------------------------------------------------------------
// Cheat sheets
// ---------------------------------------------------------------------------

export async function saveCheatSheet(sheet: CheatSheetRecord): Promise<boolean> {
  return persist(() => db.cheatsheets.put(sheet))
}

export async function getCheatSheet(id: string): Promise<CheatSheetRecord | null> {
  return withStorage<CheatSheetRecord | null>(
    async () => (await db.cheatsheets.get(id)) ?? null,
    null,
  )
}

export async function listCheatSheets(): Promise<CheatSheetRecord[]> {
  return withStorage(async () => newestUpdated(await db.cheatsheets.toArray()), [])
}

export function useCheatSheetsState(): CheatSheetRecord[] | undefined {
  return useLive<CheatSheetRecord[] | undefined>(
    async () => newestUpdated(await db.cheatsheets.toArray()),
    [],
    undefined,
  )
}

export function useCheatSheets(): CheatSheetRecord[] {
  return useCheatSheetsState() ?? EMPTY_CHEATSHEETS
}

export async function updateCheatSheet(
  id: string,
  patch: Partial<Omit<CheatSheetRecord, 'id'>>,
): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.cheatsheets.get(id)
    if (!existing) return false
    await db.cheatsheets.put({ ...existing, ...patch, id })
    return true
  }, false)
}

export async function deleteCheatSheet(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.cheatsheets.get(id)
    if (!existing) return false
    await db.cheatsheets.delete(id)
    return true
  }, false)
}

// ---------------------------------------------------------------------------
// Visualisations
// ---------------------------------------------------------------------------

export async function saveVisual(visual: VisualRecord): Promise<boolean> {
  return persist(() => db.visuals.put(visual))
}

export async function getVisual(id: string): Promise<VisualRecord | null> {
  return withStorage<VisualRecord | null>(
    async () => (await db.visuals.get(id)) ?? null,
    null,
  )
}

export async function listVisuals(): Promise<VisualRecord[]> {
  return withStorage(async () => newestUpdated(await db.visuals.toArray()), [])
}

export function useVisualsState(): VisualRecord[] | undefined {
  return useLive<VisualRecord[] | undefined>(
    async () => newestUpdated(await db.visuals.toArray()),
    [],
    undefined,
  )
}

export function useVisuals(): VisualRecord[] {
  return useVisualsState() ?? EMPTY_VISUALS
}

export async function updateVisual(
  id: string,
  patch: Partial<Omit<VisualRecord, 'id'>>,
): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.visuals.get(id)
    if (!existing) return false
    await db.visuals.put({ ...existing, ...patch, id })
    return true
  }, false)
}

export async function deleteVisual(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.visuals.get(id)
    if (!existing) return false
    await db.visuals.delete(id)
    return true
  }, false)
}

// ---------------------------------------------------------------------------
// Flashcards (structured flip-card decks)
// ---------------------------------------------------------------------------

export async function saveFlashcardDeck(deck: FlashcardDeckRecord): Promise<boolean> {
  return persist(() => db.flashcards.put(deck))
}

export async function getFlashcardDeck(id: string): Promise<FlashcardDeckRecord | null> {
  return withStorage<FlashcardDeckRecord | null>(
    async () => (await db.flashcards.get(id)) ?? null,
    null,
  )
}

export async function listFlashcardDecks(): Promise<FlashcardDeckRecord[]> {
  return withStorage(async () => newestUpdated(await db.flashcards.toArray()), [])
}

export function useFlashcardDecksState(): FlashcardDeckRecord[] | undefined {
  return useLive<FlashcardDeckRecord[] | undefined>(
    async () => newestUpdated(await db.flashcards.toArray()),
    [],
    undefined,
  )
}

export function useFlashcardDecks(): FlashcardDeckRecord[] {
  return useFlashcardDecksState() ?? EMPTY_FLASHCARDS
}

export async function updateFlashcardDeck(
  id: string,
  patch: Partial<Omit<FlashcardDeckRecord, 'id'>>,
): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.flashcards.get(id)
    if (!existing) return false
    await db.flashcards.put({ ...existing, ...patch, id })
    return true
  }, false)
}

export async function deleteFlashcardDeck(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.flashcards.get(id)
    if (!existing) return false
    await db.flashcards.delete(id)
    return true
  }, false)
}
