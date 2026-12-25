// src/features/chat/context-map-ui.ts, static token classes for context-map
// layers. Tailwind needs complete class names in source, so every layer's
// tile/swatch treatment lives here instead of being interpolated at runtime.
import type { ContextLayerId } from '@shared/types'
import type { ContextBand } from './context-budget'

export type ContextLayerTone = {
  /** Small legend swatch (same token as the tile). */
  swatch: string
  /** Tile surface + text pair kept AA-safe in all six themes. */
  tile: string
}

export const CONTEXT_LAYER_TONE: Record<ContextLayerId, ContextLayerTone> = {
  rules: {
    swatch: 'bg-primary',
    tile: 'border-foreground/30 bg-primary text-primary-foreground',
  },
  persona: {
    swatch: 'bg-accent',
    tile: 'border-foreground/20 bg-accent text-accent-foreground',
  },
  soul: {
    swatch: 'bg-hl-1',
    tile: 'border-foreground/25 bg-hl-1 text-hl-ink',
  },
  learnerMemories: {
    swatch: 'bg-hl-2',
    tile: 'border-foreground/25 bg-hl-2 text-hl-ink',
  },
  folderBrief: {
    swatch: 'bg-secondary',
    tile: 'border-foreground/20 bg-secondary text-secondary-foreground',
  },
  selfLearn: {
    swatch: 'bg-hl-3',
    tile: 'border-foreground/25 bg-hl-3 text-hl-ink',
  },
  threadMemory: {
    swatch: 'bg-sticky',
    tile: 'border-foreground/30 bg-sticky text-foreground',
  },
  history: {
    swatch: 'bg-muted',
    tile: 'border-foreground/20 bg-muted text-foreground',
  },
  studyMaterial: {
    swatch: 'bg-foreground',
    tile: 'border-foreground/40 bg-foreground text-background',
  },
  turn: {
    swatch: 'bg-card',
    tile: 'border-foreground/30 bg-card text-foreground',
  },
  free: {
    swatch: 'border border-dashed border-foreground/50 bg-background',
    tile: 'border-dashed border-foreground/40 bg-background text-muted-foreground',
  },
}

export function contextLayerTone(id: ContextLayerId): ContextLayerTone {
  return CONTEXT_LAYER_TONE[id] ?? CONTEXT_LAYER_TONE.free
}

/** Band tints shared by the header chip? no, by progress bars and percent pills. */
export const CONTEXT_BAND_BAR: Record<ContextBand, string> = {
  low: '[&_[data-slot=progress-indicator]]:bg-hl-3',
  mid: '[&_[data-slot=progress-indicator]]:bg-hl-1',
  high: '[&_[data-slot=progress-indicator]]:bg-hl-2',
}

export const CONTEXT_BAND_CHIP: Record<ContextBand, string> = {
  low: 'border-foreground/30 bg-hl-3 text-hl-ink',
  mid: 'border-foreground/30 bg-hl-1 text-hl-ink',
  high: 'border-foreground/30 bg-hl-2 text-hl-ink',
}
