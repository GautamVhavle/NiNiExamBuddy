// src/lib/pixel-glyphs/engine.ts, the tiny 60 fps canvas engine behind the
// gamification flame (streak) and brain (Dimaag Points). It shares one clock
// with the other runtime pixel art, pauses offscreen, and draws one calm frame
// under reduced motion. No external assets.
import { GLYPHS, GLYPH_GRID, type GlyphPalette } from './sprites'
import type {
  PixelGlyphController,
  PixelGlyphId,
  PixelGlyphOptions,
} from './types'

type Rgb = { r: number; g: number; b: number }
const rgbCache = new Map<string, Rgb>()
const opaqueCache = new Map<string, number>()

function parseHex(hex: string): Rgb {
  const cached = rgbCache.get(hex)
  if (cached) return cached
  const value = hex.replace('#', '')
  const num = Number.parseInt(value, 16)
  const rgb = { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
  rgbCache.set(hex, rgb)
  return rgb
}

function packOpaque(hex: string): number {
  const cached = opaqueCache.get(hex)
  if (cached !== undefined) return cached
  const { r, g, b } = parseHex(hex)
  const packed = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
  opaqueCache.set(hex, packed)
  return packed
}

type TickFn = (dt: number) => void
const tickers = new Set<TickFn>()
let rafId = 0
let lastFrame = 0

function runFrame(timestamp: number): void {
  const dt = lastFrame > 0 ? Math.min(0.05, (timestamp - lastFrame) / 1000) : 1 / 60
  lastFrame = timestamp
  for (const tick of [...tickers]) tick(dt)
  if (tickers.size > 0 && typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(runFrame)
  } else {
    rafId = 0
    lastFrame = 0
  }
}

function addTicker(tick: TickFn): () => void {
  tickers.add(tick)
  if (rafId === 0 && typeof requestAnimationFrame === 'function') {
    lastFrame = 0
    rafId = requestAnimationFrame(runFrame)
  }
  return () => {
    tickers.delete(tick)
    if (tickers.size === 0 && rafId !== 0 && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId)
      rafId = 0
      lastFrame = 0
    }
  }
}

/** Rising embers: x position, start offset, loop phase. */
const EMBERS: readonly (readonly [number, number, number])[] = [
  [4, 0, 0],
  [8, 1, 0.38],
  [6, 2, 0.72],
]

/**
 * Creates a live pixel-glyph renderer bound to a square canvas. The canvas
 * fills its parent; the engine keeps a DPR-aware backing store.
 */
export function createPixelGlyph(options: PixelGlyphOptions): PixelGlyphController {
  const canvas = options.canvas
  const ctx = canvas.getContext('2d')
  const buffer = document.createElement('canvas')
  buffer.width = GLYPH_GRID
  buffer.height = GLYPH_GRID
  const bufferCtx = buffer.getContext('2d')
  const imageData =
    bufferCtx?.createImageData(GLYPH_GRID, GLYPH_GRID) ?? new ImageData(GLYPH_GRID, GLYPH_GRID)
  const pixels = new Uint32Array(imageData.data.buffer)

  let glyph: PixelGlyphId = options.glyph
  let active = options.active ?? true
  let reduced = options.reduced ?? false
  let size = options.size ?? 20
  let time = 0
  let destroyed = false
  let visible = true
  let unsubscribeTicker: (() => void) | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let resizeObserver: ResizeObserver | null = null

  function putPixel(x: number, y: number, color: string, alpha = 1): void {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= GLYPH_GRID || iy < 0 || iy >= GLYPH_GRID) return
    const index = iy * GLYPH_GRID + ix
    if (alpha >= 0.999) {
      pixels[index] = packOpaque(color)
      return
    }
    const next = parseHex(color)
    const previous = pixels[index] ?? 0
    const prevA = (previous >>> 24) / 255
    const prevR = previous & 255
    const prevG = (previous >>> 8) & 255
    const prevB = (previous >>> 16) & 255
    const outA = alpha + prevA * (1 - alpha)
    if (outA <= 0.001) {
      pixels[index] = 0
      return
    }
    const r = Math.round((next.r * alpha + prevR * prevA * (1 - alpha)) / outA)
    const g = Math.round((next.g * alpha + prevG * prevA * (1 - alpha)) / outA)
    const b = Math.round((next.b * alpha + prevB * prevA * (1 - alpha)) / outA)
    pixels[index] = ((Math.round(outA * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0
  }

  function clear(): void {
    pixels.fill(0)
  }

  function paletteFor(id: PixelGlyphId): GlyphPalette {
    const sprite = GLYPHS[id]
    return active ? sprite.active : sprite.idle
  }

  function drawMask(id: PixelGlyphId, palette: GlyphPalette, rowShift?: (y: number) => number): void {
    const mask = GLYPHS[id].mask
    for (let y = 0; y < mask.length; y += 1) {
      const row = mask[y] ?? ''
      const shift = rowShift ? rowShift(y) : 0
      for (let x = 0; x < row.length; x += 1) {
        const color = palette[row[x] ?? '.']
        if (color) putPixel(x + shift, y, color)
      }
    }
  }

  function paintFlame(): void {
    const palette = paletteFor('flame')
    const frame = Math.floor(time * 7) % 4
    const sway = [-1, 0, 1, 0][frame] ?? 0
    const shift = (y: number): number => (y <= 3 ? sway : y === 4 ? Math.trunc(sway / 2) : 0)
    drawMask('flame', palette, shift)

    if (!active) return
    // Hot core flickers between yellow and pale yellow, one pixel at a time.
    const core = [
      [6, 7],
      [7, 7],
      [6, 8],
      [7, 8],
    ] as const
    const glow = core[Math.floor(time * 5) % core.length]
    if (glow) putPixel(glow[0], glow[1], palette.w ?? '#FFF3B0')

    // Rising embers loop above the flame; deterministic so screenshots stay stable.
    const cycle = (time * 0.55) % 1
    for (const [ex, offset, phase] of EMBERS) {
      const p = (cycle + phase) % 1
      const ey = 4 - offset - Math.floor(p * 6)
      if (ey < 0 || p > 0.82) continue
      const wobble = Math.round(Math.sin((p + phase) * Math.PI * 2) * 0.7)
      putPixel(ex + wobble, ey, p < 0.45 ? palette.w ?? '#FFF3B0' : palette.f ?? '#FF9C48')
    }
  }

  function paintBrain(): void {
    const palette = paletteFor('brain')
    drawMask('brain', palette)
    if (!active) return

    // A soft four-step neural pulse travels left → both → right → both.
    const step = Math.floor(time * 4) % 4
    const glowLeft = step === 0 || step === 1
    const glowRight = step === 1 || step === 2
    const light = palette.l ?? '#FFD0E2'
    if (glowLeft) {
      putPixel(2, 4, light)
      putPixel(2, 6, light)
      putPixel(3, 3, light)
    }
    if (glowRight) {
      putPixel(9, 4, light)
      putPixel(9, 6, light)
      putPixel(8, 3, light)
    }
    // A single spark blinks above the right lobe every couple of seconds.
    const sparkPhase = time % 2.0
    if (sparkPhase < 0.5) {
      const bright = sparkPhase < 0.25
      putPixel(10, 0, bright ? '#FFE066' : '#FFD447')
      putPixel(9, 0, bright ? '#FFD447' : '#C79E2E')
    }
  }

  function paint(): void {
    clear()
    if (glyph === 'flame') paintFlame()
    else paintBrain()
    if (!bufferCtx) return
    bufferCtx.putImageData(imageData, 0, 0)
  }

  function resize(): void {
    const dpr = typeof window !== 'undefined' ? Math.min(3, window.devicePixelRatio || 1) : 1
    const cssSize = canvas.clientWidth || canvas.clientHeight || size
    const target = Math.max(1, Math.round(cssSize * dpr))
    if (canvas.width !== target || canvas.height !== target) {
      canvas.width = target
      canvas.height = target
    }
  }

  function blit(): void {
    if (!ctx) return
    const target = canvas.width
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, target, target)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(buffer, 0, 0, GLYPH_GRID, GLYPH_GRID, 0, 0, target, target)
  }

  function render(): void {
    paint()
    resize()
    blit()
  }

  function startTicker(): void {
    if (unsubscribeTicker || reduced || destroyed || !visible) return
    unsubscribeTicker = addTicker((dt) => {
      time += dt * (active ? 1 : 0.45)
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      render()
    })
  }

  function stopTicker(): void {
    unsubscribeTicker?.()
    unsubscribeTicker = null
  }

  function syncTicker(): void {
    if (reduced || !visible) {
      stopTicker()
      render()
      return
    }
    render()
    startTicker()
  }

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      render()
    })
    resizeObserver.observe(canvas)
  }

  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[0]
      visible = entry?.isIntersecting ?? true
      syncTicker()
    })
    intersectionObserver.observe(canvas)
  }

  syncTicker()

  return {
    setGlyph(next) {
      if (glyph === next) return
      glyph = next
      syncTicker()
    },
    setActive(next) {
      if (active === next) return
      active = next
      if (reduced) render()
    },
    setReduced(next) {
      if (reduced === next) return
      reduced = next
      syncTicker()
    },
    destroy() {
      destroyed = true
      stopTicker()
      intersectionObserver?.disconnect()
      resizeObserver?.disconnect()
      intersectionObserver = null
      resizeObserver = null
    },
  }
}
