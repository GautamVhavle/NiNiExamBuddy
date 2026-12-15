// src/lib/notebook-style.ts, folder palette shared by sidebar, dialogs and library.
// Colours reuse theme tokens so every folder accent stays harmonious in all 6 themes.

export const NOTEBOOK_COLOR_IDS = [0, 1, 2, 3, 4, 5, 6] as const

export type NotebookColorIndex = (typeof NOTEBOOK_COLOR_IDS)[number]

export type NotebookColorOption = {
  index: NotebookColorIndex
  cssVar: string
}

export const NOTEBOOK_COLORS: readonly NotebookColorOption[] = [
  { index: 0, cssVar: 'var(--hl-1)' },
  { index: 1, cssVar: 'var(--hl-2)' },
  { index: 2, cssVar: 'var(--hl-3)' },
  { index: 3, cssVar: 'var(--chart-1)' },
  { index: 4, cssVar: 'var(--chart-2)' },
  { index: 5, cssVar: 'var(--chart-3)' },
  { index: 6, cssVar: 'var(--chart-5)' },
] as const

export function isNotebookColorIndex(value: unknown): value is NotebookColorIndex {
  return NOTEBOOK_COLOR_IDS.includes(value as NotebookColorIndex)
}

export function normalizeNotebookColor(value: unknown): NotebookColorIndex {
  return NOTEBOOK_COLOR_IDS.includes(value as NotebookColorIndex)
    ? (value as NotebookColorIndex)
    : 0
}

export function notebookAccent(colorIndex: NotebookColorIndex | undefined): string {
  const index = normalizeNotebookColor(colorIndex ?? 0)
  return NOTEBOOK_COLORS.find((color) => color.index === index)?.cssVar ?? 'var(--hl-1)'
}

/** Accent-tinted surface used behind folder icons and active rows. */
export function notebookTint(colorIndex: NotebookColorIndex | undefined, percent: number): string {
  const accent = notebookAccent(colorIndex)
  const clamped = Math.min(100, Math.max(0, percent))
  return `color-mix(in oklch, ${accent} ${clamped}%, var(--sidebar))`
}
