import { create } from 'zustand'

type ShortcutsState = {
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

/** Tiny UI store: the platform-tailored shortcuts sheet is mounted once in the shell. */
export const useShortcuts = create<ShortcutsState>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((state) => ({ open: !state.open })),
}))

export const openShortcuts = (): void => {
  useShortcuts.getState().setOpen(true)
}
