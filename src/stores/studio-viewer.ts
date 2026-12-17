// Global viewer state for studio creations. Any page/dialog can call openGame /
// openCheatSheet / openVisual / openFlashcard and StudioViewerHost renders the
// full-screen player on top of the app shell.
import { create } from 'zustand'
import type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  VisualRecord,
} from '@/lib/db'

export type StudioViewerTarget =
  | { kind: 'game'; record: GameRecord }
  | { kind: 'cheatsheet'; record: CheatSheetRecord }
  | { kind: 'visual'; record: VisualRecord }
  | { kind: 'flashcard'; record: FlashcardDeckRecord }

type StudioViewerState = {
  active: StudioViewerTarget | null
  openGame: (record: GameRecord) => void
  openCheatSheet: (record: CheatSheetRecord) => void
  openVisual: (record: VisualRecord) => void
  openFlashcard: (record: FlashcardDeckRecord) => void
  updateGame: (record: GameRecord) => void
  updateCheatSheet: (record: CheatSheetRecord) => void
  updateVisual: (record: VisualRecord) => void
  updateFlashcard: (record: FlashcardDeckRecord) => void
  close: () => void
}

export const useStudioViewer = create<StudioViewerState>((set) => ({
  active: null,
  openGame: (record) => set({ active: { kind: 'game', record } }),
  openCheatSheet: (record) => set({ active: { kind: 'cheatsheet', record } }),
  openVisual: (record) => set({ active: { kind: 'visual', record } }),
  openFlashcard: (record) => set({ active: { kind: 'flashcard', record } }),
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
  updateFlashcard: (record) =>
    set((state) =>
      state.active?.kind === 'flashcard' && state.active.record.id === record.id
        ? { active: { kind: 'flashcard', record } }
        : state,
    ),
  close: () => set({ active: null }),
}))
