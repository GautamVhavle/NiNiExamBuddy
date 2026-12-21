// Shared presentation helpers for studio artifacts: turns a finished artifact
// into the metadata stored on records, and derives deterministic library cover
// tokens from that metadata (no storage, no randomness, no new fields).
import type { CSSProperties } from 'react'
import type { StudioArtifact, StudioArtifactMeta } from '@shared/types'
import type { StudioKind } from '@/lib/db'

/** Picks the metadata fields of a finished artifact (drops kind/html/repaired). */
export function metaFromArtifact(artifact: StudioArtifact): StudioArtifactMeta {
  const meta: StudioArtifactMeta = {
    title: artifact.title,
    topic: artifact.topic,
    description: artifact.description,
  }
  if (artifact.mechanic) meta.mechanic = artifact.mechanic
  if (artifact.artStyle) meta.artStyle = artifact.artStyle
  if (artifact.howToPlay && artifact.howToPlay.length > 0) meta.howToPlay = artifact.howToPlay
  return meta
}

/** Token palettes a generated library cover can use (AA-safe with their ink). */
export type StudioCoverPalette = 'hl-1' | 'hl-2' | 'hl-3' | 'sticky'

/** CSS pattern layer drawn over a generated library cover. */
export type StudioCoverPattern = 'dots' | 'stripes' | 'grid' | 'diagonal'

/** Slight paper tilt for the kind sticker on a cover. */
export type StudioCoverTilt = -1 | 0 | 1

/** Strings a cover hashes: identity, kind and existing artifact metadata. */
export type StudioCoverSource = {
  id: string
  kind: StudioKind
  title?: string
  topic?: string
  /** `meta.artStyle` from generated artifacts. */
  artStyle?: string
  /** `meta.mechanic` from generated games. */
  mechanic?: string
  /** Existing mode/flavour string (for example visual `mode`). */
  theme?: string
}

export type StudioCoverSeed = {
  palette: StudioCoverPalette
  accent: StudioCoverPalette
  pattern: StudioCoverPattern
  motif: number
  tilt: StudioCoverTilt
}

/** Stable 32-bit FNV-1a hash used to pick cover tokens deterministically. */
export function hashStudioCover(input: string): number {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const COVER_PALETTES: readonly StudioCoverPalette[] = ['hl-1', 'hl-2', 'hl-3', 'sticky']
const COVER_PATTERNS: readonly StudioCoverPattern[] = ['dots', 'stripes', 'grid', 'diagonal']

/**
 * Deterministic cover seed for an artifact card. The same record always gets
 * the same palette, pattern and motif; different kinds, ids or metadata strings
 * drift to different combinations. No random, clock or storage involved.
 */
export function studioCoverSeed(source: StudioCoverSource): StudioCoverSeed {
  const hash = hashStudioCover(
    [
      source.kind,
      source.id,
      source.title ?? '',
      source.topic ?? '',
      source.artStyle ?? '',
      source.mechanic ?? '',
      source.theme ?? '',
    ].join('|'),
  )
  const paletteIndex = hash % COVER_PALETTES.length
  const palette = COVER_PALETTES[paletteIndex] ?? 'hl-1'
  const accentIndex =
    (paletteIndex + 1 + ((hash >>> 3) % (COVER_PALETTES.length - 1))) % COVER_PALETTES.length
  const accent = COVER_PALETTES[accentIndex] ?? 'hl-2'
  const pattern = COVER_PATTERNS[(hash >>> 5) % COVER_PATTERNS.length] ?? 'dots'
  const motif = (hash >>> 8) % 4
  const tilt = (((hash >>> 11) % 3) - 1) as StudioCoverTilt
  return { palette, accent, pattern, motif, tilt }
}

/** Cover face + ink classes per token palette. */
export const STUDIO_COVER_PALETTE_CLASS: Record<StudioCoverPalette, string> = {
  'hl-1': 'bg-hl-1 text-hl-ink',
  'hl-2': 'bg-hl-2 text-hl-ink',
  'hl-3': 'bg-hl-3 text-hl-ink',
  sticky: 'bg-sticky text-foreground',
}

/** Accent ink classes for the decorative motif shapes. */
export const STUDIO_COVER_INK_CLASS: Record<StudioCoverPalette, string> = {
  'hl-1': 'text-hl-1',
  'hl-2': 'text-hl-2',
  'hl-3': 'text-hl-3',
  sticky: 'text-sticky',
}

/** Static tilt classes for the kind sticker. */
export const STUDIO_COVER_TILT_CLASS: Record<StudioCoverTilt, string> = {
  [-1]: '-rotate-2',
  0: 'rotate-0',
  1: 'rotate-2',
}

/** CSS-only pattern layer; `currentColor` inherits the cover palette ink. */
export const STUDIO_COVER_PATTERN_STYLE: Record<StudioCoverPattern, CSSProperties> = {
  dots: {
    backgroundImage: 'radial-gradient(circle at center, currentColor 1.25px, transparent 1.6px)',
    backgroundSize: '12px 12px',
  },
  stripes: {
    backgroundImage: 'repeating-linear-gradient(135deg, currentColor 0 2px, transparent 2px 12px)',
  },
  grid: {
    backgroundImage:
      'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)',
    backgroundSize: '14px 14px',
  },
  diagonal: {
    backgroundImage:
      'repeating-linear-gradient(45deg, currentColor 0 2px, transparent 2px 14px), repeating-linear-gradient(-45deg, currentColor 0 2px, transparent 2px 14px)',
  },
}
