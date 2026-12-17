export const PIXEL_GLYPH_IDS = ['flame', 'brain'] as const

export type PixelGlyphId = (typeof PIXEL_GLYPH_IDS)[number]

export type PixelGlyphOptions = {
  canvas: HTMLCanvasElement
  glyph: PixelGlyphId
  active?: boolean
  reduced?: boolean
  size?: number
}

export type PixelGlyphController = {
  setGlyph(glyph: PixelGlyphId): void
  setActive(active: boolean): void
  setReduced(reduced: boolean): void
  destroy(): void
}
