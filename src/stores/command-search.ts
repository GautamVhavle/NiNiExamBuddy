import { create } from 'zustand'

type CommandSearchState = {
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

/** Tiny UI store: the palette is mounted once in the shell, opened from ⌘K or the sidebar search row. */
export const useCommandSearch = create<CommandSearchState>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((state) => ({ open: !state.open })),
}))

export const openCommandSearch = (): void => {
  useCommandSearch.getState().setOpen(true)
}
