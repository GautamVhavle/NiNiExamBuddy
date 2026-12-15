import type { CatPalette } from './types'

/**
 * Two hand-tuned palettes cover all six app themes: `.dark` themes (Raat 2
 * Baje, Chalk & Duster, Diwali Dhamaka) use the night palette, the three paper
 * themes use the day palette. Contrast was checked against every theme paper.
 */
export const CAT_PALETTES: { light: CatPalette; dark: CatPalette } = {
  light: {
    outline: '#3A2233',
    fur: '#F79B4A',
    furLight: '#FFC078',
    furDark: '#D9792C',
    brow: '#A9531A',
    cream: '#FFF1DC',
    ear: '#F2859E',
    blush: '#FFB0BE',
    nose: '#EE6A86',
    whisker: '#4A2A3A',
    eye: '#241826',
    iris: '#8A4F2D',
    white: '#FFFFFF',
    mouth: '#4A2A3A',
    tongue: '#F58FA8',
    gold: '#FFD84D',
    goldLight: '#FFF3B0',
    heart: '#FF5C8A',
    heartLight: '#FFB3C8',
    alert: '#FF5C6C',
    tear: '#4FA3F7',
    bubbleFill: '#FFFFFF',
    bubbleStroke: '#3A2233',
  },
  dark: {
    outline: '#22122A',
    fur: '#FF9C48',
    furLight: '#FFC582',
    furDark: '#DB7B2E',
    brow: '#8F4A14',
    cream: '#FFEBD0',
    ear: '#F27A95',
    blush: '#FF9FB3',
    nose: '#FF7591',
    whisker: '#FFEBD0',
    eye: '#1B1120',
    iris: '#A4602F',
    white: '#FFFFFF',
    mouth: '#3A2030',
    tongue: '#F58FA8',
    gold: '#FFE066',
    goldLight: '#FFF7CC',
    heart: '#FF6B96',
    heartLight: '#FFC0D3',
    alert: '#FF7A7A',
    tear: '#6BB8FF',
    bubbleFill: '#2E2648',
    bubbleStroke: '#FFEBD0',
  },
}

type ThemeListener = (dark: boolean) => void

const listeners = new Set<ThemeListener>()
let observer: MutationObserver | null = null
let lastDark: boolean | null = null

function readDark(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.classList.contains('dark')
}

function notify(): void {
  const dark = readDark()
  if (dark === lastDark) return
  lastDark = dark
  for (const listener of listeners) listener(dark)
}

/** Subscribe to light/dark switches on `<html>` (shared observer, one per page). */
export function subscribeCatTheme(listener: ThemeListener): () => void {
  if (typeof document !== 'undefined' && !observer && typeof MutationObserver !== 'undefined') {
    lastDark = readDark()
    observer = new MutationObserver(notify)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      observer?.disconnect()
      observer = null
      lastDark = null
    }
  }
}

export function isDarkDocument(): boolean {
  return readDark()
}
