// src/stores/sidebar-prefs.ts, sidebar UI preferences (sections open/closed,
// folder expand state) kept out of `nini:settings` so they never touch the
// settings migration. Bad or missing storage resets to defaults silently.
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { createScopedStateStorage } from '@/lib/user-scope'

export type SidebarSectionId = 'pinned' | 'folders' | 'recent' | 'studio'

type SidebarPrefsData = {
  /** true = collapsed. Missing means open. */
  collapsedSections: Partial<Record<SidebarSectionId, boolean>>
  /** folderId -> open. Missing means collapsed (folders start closed). */
  expandedFolders: Record<string, boolean>
}

export type SidebarPrefs = SidebarPrefsData & {
  toggleSection: (id: SidebarSectionId) => void
  setFolderExpanded: (folderId: string, open: boolean) => void
  /** Forgets folders that no longer exist so the stored map cannot grow forever. */
  pruneFolders: (liveIds: readonly string[]) => void
}

const SECTION_IDS: readonly SidebarSectionId[] = ['pinned', 'folders', 'recent', 'studio']

// Studio starts collapsed so the tools nav is four quiet rows; the chat
// sections start open and every folder starts collapsed.
const SECTION_DEFAULT_COLLAPSED: Record<SidebarSectionId, boolean> = {
  pinned: false,
  folders: false,
  recent: false,
  studio: true,
}

const emptyData = (): SidebarPrefsData => ({ collapsedSections: {}, expandedFolders: {} })

/** Coerce untrusted persisted prefs (old or hand-edited localStorage) to safe values. */
const sanitize = (persisted: unknown): SidebarPrefsData => {
  if (!persisted || typeof persisted !== 'object') return emptyData()
  const raw = persisted as Record<string, unknown>
  const collapsed: Partial<Record<SidebarSectionId, boolean>> = {}
  if (raw.collapsedSections && typeof raw.collapsedSections === 'object') {
    const source = raw.collapsedSections as Record<string, unknown>
    for (const id of SECTION_IDS) {
      const value = source[id]
      if (typeof value === 'boolean') collapsed[id] = value
    }
  }
  const folders: Record<string, boolean> = {}
  if (raw.expandedFolders && typeof raw.expandedFolders === 'object') {
    for (const [id, value] of Object.entries(raw.expandedFolders as Record<string, unknown>)) {
      if (typeof value === 'boolean') folders[id] = value
    }
  }
  return { collapsedSections: collapsed, expandedFolders: folders }
}

const toData = (state: SidebarPrefs): SidebarPrefsData => ({
  collapsedSections: state.collapsedSections,
  expandedFolders: state.expandedFolders,
})

export const useSidebarPrefs = create<SidebarPrefs>()(
  persist(
    (set) => ({
      ...emptyData(),
      toggleSection: (id) =>
        set((state) => ({
          collapsedSections: {
            ...state.collapsedSections,
            [id]: !isSectionCollapsed(state.collapsedSections, id),
          },
        })),
      setFolderExpanded: (folderId, open) =>
        set((state) => {
          if ((state.expandedFolders[folderId] ?? false) === open) return state
          return { expandedFolders: { ...state.expandedFolders, [folderId]: open } }
        }),
      pruneFolders: (liveIds) =>
        set((state) => {
          const live = new Set(liveIds)
          const keys = Object.keys(state.expandedFolders)
          if (keys.every((key) => live.has(key))) return state
          const next: Record<string, boolean> = {}
          for (const key of keys) {
            const value = state.expandedFolders[key]
            if (live.has(key) && value !== undefined) next[key] = value
          }
          return { expandedFolders: next }
        }),
    }),
    {
      name: 'nini:sidebar',
      storage: createJSONStorage(createScopedStateStorage),
      version: 1,
      partialize: toData,
      migrate: (persisted) => sanitize(persisted),
      merge: (persisted, current) => ({ ...current, ...sanitize(persisted) }),
    },
  ),
)

/** True when a section is collapsed; missing entries fall back to the section default. */
export const isSectionCollapsed = (
  collapsedSections: SidebarPrefsData['collapsedSections'],
  id: SidebarSectionId,
): boolean => collapsedSections[id] ?? SECTION_DEFAULT_COLLAPSED[id]
