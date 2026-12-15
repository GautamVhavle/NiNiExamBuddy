// src/lib/confetti.ts — lazy-loaded celebration confetti. Canvas confetti is
// only imported when a celebration actually fires, so it never rides in the
// shell or first-paint chunks.
import type { Options } from 'canvas-confetti'

/** Current theme's highlighter + primary colours for confetti particles. */
export function themeConfettiColors(): string[] {
  const styles = getComputedStyle(document.documentElement)
  return ['--hl-1', '--hl-2', '--hl-3', '--primary']
    .map((token) => styles.getPropertyValue(token).trim())
    .filter((value) => value.length > 0)
}

/** Fires confetti after loading the canvas-confetti chunk; failures are swallowed. */
export async function fireConfetti(options: Options): Promise<void> {
  try {
    const { default: confetti } = await import('canvas-confetti')
    void confetti({ disableForReducedMotion: true, ...options })
  } catch {
    // Confetti is a nicety; it must never block the action that triggered it.
  }
}
