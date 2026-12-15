// Global viewer state for studio creations. Any page/dialog can call openGame /
// openCheatSheet / openVisual and StudioViewerHost renders the full-screen
// player on top of the app shell.
import { create } from 'zustand'
import type { CheatSheetRecord, GameRecord, VisualRecord } from '@/lib/db'

export type StudioViewerTarget =
  | { kind: 'game'; record: GameRecord }
  | { kind: 'cheatsheet'; record: CheatSheetRecord }
  | { kind: 'visual'; record: VisualRecord }

type StudioViewerState = {
  active: StudioViewerTarget | null
  openGame: (record: GameRecord) => void
  openCheatSheet: (record: CheatSheetRecord) => void
  openVisual: (record: VisualRecord) => void
  updateGame: (record: GameRecord) => void
  updateCheatSheet: (record: CheatSheetRecord) => void
  updateVisual: (record: VisualRecord) => void
  close: () => void
}

export const useStudioViewer = create<StudioViewerState>((set) => ({
  active: null,
  openGame: (record) => set({ active: { kind: 'game', record } }),
  openCheatSheet: (record) => set({ active: { kind: 'cheatsheet', record } }),
  openVisual: (record) => set({ active: { kind: 'visual', record } }),
  updateGame: (record) =>
    set((state) =>
      state.active?.kind === 'game' && state.active.record.id === record.id
        ? { active: { kind: 'game', record } }
        : state,
    ),
  updateCheatSheet: (record) =>
    set((state) =>
      state.active?.kind === 'cheatsheet' && state.active.record.id === record.id
        ? { active: { kind: 'cheatsheet', record } }
        : state,
    ),
  updateVisual: (record) =>
    set((state) =>
      state.active?.kind === 'visual' && state.active.record.id === record.id
        ? { active: { kind: 'visual', record } }
        : state,
    ),
  close: () => set({ active: null }),
}))
