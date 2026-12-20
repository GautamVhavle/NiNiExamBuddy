// src/lib/nini-cat/engine.ts, the NiNi pixel cat renderer: shared 60 fps clock,
// cursor-following gaze + head tilt, breathing, blinking, ear twitches, mood
// behaviours (thinking bubble, creating pencil, Zzz, tears, bursts), ten click
// tricks with clickable props, and light/dark palettes that follow the app
// theme. Pauses offscreen and renders a single calm frame under reduced motion.
import { paintCatFace, CAT_GRID, type PixelSink } from './mask'
import {
  ITEM_COLORS,
  ITEM_SPRITES,
  paintBubble,
  paintPaw,
  paintSprite,
  PAW_SIZE,
  type ItemSpriteName,
} from './items'
import { CAT_PALETTES, isDarkDocument, subscribeCatTheme } from './palette'
import type {
  CatBrows,
  CatEyes,
  CatFace,
  CatMood,
  CatMouth,
  CatPalette,
  CatPose,
  CatTrick,
  NiniCatController,
  NiniCatOptions,
} from './types'
import { CAT_TRICKS } from './types'

const GRID = CAT_GRID
const CENTER_X = GRID / 2
const SHADOW_Y = 35
const ANCHOR_Y = 36

// ---------------------------------------------------------------- tiny math

const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value

const easeOut = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
const easeInOut = (t: number): number => {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

// ---------------------------------------------------------------- mood faces

type MoodFace = {
  eyes: CatEyes
  mouth: CatMouth
  brows: CatBrows
  look?: readonly [number, number]
}

const BASE_FACES: Record<CatMood, MoodFace> = {
  idle: { eyes: 'open', mouth: 'smile', brows: 'none' },
  curious: { eyes: 'wide', mouth: 'o', brows: 'raised' },
  thinking: { eyes: 'open', mouth: 'flat', brows: 'none', look: [2, -1] },
  creating: { eyes: 'open', mouth: 'smile', brows: 'focus', look: [2, 1] },
  celebrating: { eyes: 'happy', mouth: 'open', brows: 'none', look: [0, 0] },
  smug: { eyes: 'half', mouth: 'smirk', brows: 'smug' },
  shocked: { eyes: 'shock', mouth: 'o', brows: 'raised', look: [0, 0] },
  sleepy: { eyes: 'blink', mouth: 'flat', brows: 'none', look: [0, 0] },
  sad: { eyes: 'sad', mouth: 'frown', brows: 'sad', look: [0, 0] },
  peek: { eyes: 'open', mouth: 'smile', brows: 'raised' },
}

// ---------------------------------------------------------------- trick data

const TRICK_DURATION: Record<CatTrick, number> = {
  hearts: 2.0,
  fish: 2.6,
  yarn: 2.8,
  butterfly: 3.4,
  blep: 1.8,
  yawn: 3.0,
  sneeze: 2.0,
  laser: 2.8,
  paw: 2.0,
  star: 2.2,
}

const TRICK_REDUCED_AGE: Record<CatTrick, number> = {
  hearts: 0.4,
  fish: 1.35,
  yarn: 1.25,
  butterfly: 1.2,
  blep: 0.5,
  yawn: 0.8,
  sneeze: 0.75,
  laser: 1.0,
  paw: 0.6,
  star: 0.5,
}

type FishState = { x: number; y: number; pokedAt: number }
type YarnState = { x: number; y: number; vx: number; vy: number; pokedAt: number }
type ButterflyState = { x: number; y: number; pokedAt: number }
type DotState = { x: number; y: number; visible: boolean; pokedAt: number }
type PawState = { x: number; y: number; pokedAt: number }

type TrickRun = {
  kind: CatTrick
  age: number
  duration: number
  flags: number
  fish?: FishState
  yarn?: YarnState
  butterfly?: ButterflyState
  dot?: DotState
  paw?: PawState
}

type Particle = {
  sprite: ItemSpriteName
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  age: number
  life: number
  wobble: number
  wobbleSpeed: number
  phase: number
}

// ---------------------------------------------------------------- colour cache

type Rgb = { r: number; g: number; b: number }
const rgbCache = new Map<string, Rgb>()
const opaqueCache = new Map<string, number>()

function parseHex(hex: string): Rgb {
  const cached = rgbCache.get(hex)
  if (cached) return cached
  let value = hex.replace('#', '')
  if (value.length === 3) value = value.replace(/./g, '$&$&')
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

// ---------------------------------------------------------------- shared clock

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

// ---------------------------------------------------------------- shared pointer

let pointerX = 0
let pointerY = 0
let pointerActive = false
let pointerBound = false
let pointerSeq = 0
let finePointer: boolean | null = null

function hasFinePointer(): boolean {
  if (finePointer === null) {
    finePointer =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(hover: hover) and (pointer: fine)').matches
        : false
  }
  return finePointer
}

function bindPointer(): void {
  if (pointerBound || typeof window === 'undefined') return
  pointerBound = true
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return
      pointerX = event.clientX
      pointerY = event.clientY
      pointerActive = true
      pointerSeq += 1
    },
    { passive: true },
  )
  window.addEventListener('blur', () => {
    pointerActive = false
  })
  document.documentElement.addEventListener('pointerleave', () => {
    pointerActive = false
  })
}

// ---------------------------------------------------------------- springs

type Spring = { value: number; vel: number; k: number; c: number }

function makeSpring(k: number, c: number): Spring {
  return { value: 0, vel: 0, k, c }
}

function stepSpring(spring: Spring, dt: number): void {
  const steps = Math.max(1, Math.ceil(dt / 0.004))
  const h = dt / steps
  for (let i = 0; i < steps; i += 1) {
    const accel = -spring.k * spring.value - spring.c * spring.vel
    spring.vel += accel * h
    spring.value += spring.vel * h
  }
}

const NEUTRAL_CAT_POSE: CatPose = { shear: 0, xShift: 0, earTwitch: 0 }

type FramePose = {
  lift: number
  offsetX: number
  sx: number
  sy: number
  shadowHop: number
}

const NEUTRAL_FRAME_POSE: FramePose = {
  lift: 0,
  offsetX: 0,
  sx: 1,
  sy: 1,
  shadowHop: 0,
}

/**
 * Creates an interactive NiNi cat renderer bound to a canvas. The canvas fills
 * its parent (square); the engine keeps its own DPR-aware backing store.
 */
export function createNiniCat(options: NiniCatOptions): NiniCatController {
  const canvas = options.canvas
  const ctx = canvas.getContext('2d')
  const buffer = document.createElement('canvas')
  buffer.width = GRID
  buffer.height = GRID
  const bufferCtx = buffer.getContext('2d')
  const imageData = bufferCtx?.createImageData(GRID, GRID) ?? new ImageData(GRID, GRID)
  const pixels = new Uint32Array(imageData.data.buffer)

  let mood: CatMood = options.mood ?? 'idle'
  let track = options.track ?? true
  let reduced = options.reduced ?? false
  let isDark = isDarkDocument()
  let palette: CatPalette = isDark ? CAT_PALETTES.dark : CAT_PALETTES.light
  let time = 0
  let destroyed = false
  let visible = true

  let unsubscribeTicker: (() => void) | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let resizeObserver: ResizeObserver | null = null
  let unsubscribeTheme: (() => void) | null = null

  let cachedRect = { left: 0, top: 0, width: 0, height: 0 }
  let cachedRectSeq = -1
  let cachedRectAt = -1
  let rectDirty = true

  let gazeX = 0
  let gazeY = 0
  let headX = 0
  let pointerLastActiveAt = -100
  let lastPointerSeq = -1
  let lookTargetX = 0
  let lookTargetY = 0
  let lookUntil = 0
  let nextLookAt = 0.8 + Math.random() * 1.6
  let blinkTimer = 2.2 + Math.random() * 2.4
  let doubleBlinkAt = 0
  let blinkUntil = 0
  let fidgetTimer = 2.8 + Math.random() * 3.2
  let twitchUntil = 0
  let twitchDir = 1
  let tiltStart = 0
  let tiltUntil = 0
  let tiltDir = 1
  let sighUntil = 0
  let droopValue = 0
  const breathPhase = Math.random() * Math.PI * 2
  let zTimer = 0.5
  let tearTimer = 0.4
  let sparkTimer = 1.2
  let questionTimer = 1.4
  let hopTimer = 0.25
  let scribbleTimer = 0.1

  let activeTrick: TrickRun | null = null
  let trickDeck: CatTrick[] = []
  let lastTrick: CatTrick | null = null
  let reducedTrickFace: Partial<CatFace> | null = null
  let reducedTimer: number | null = null
  let particles: Particle[] = []

  const hopSpring = makeSpring(205, 10.5)
  const squashSpring = makeSpring(330, 15)
  const slideSpring = makeSpring(240, 12)

  bindPointer()

  // ------------------------------------------------------------ pixel buffer

  function putPixel(x: number, y: number, hex: string, alpha = 1): void {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= GRID || iy < 0 || iy >= GRID) return
    const index = iy * GRID + ix
    if (alpha >= 0.999) {
      pixels[index] = packOpaque(hex)
      return
    }
    const next = parseHex(hex)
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

  const sink: PixelSink = { set: putPixel }

  function itemColors(): Record<string, string> {
    return { ...ITEM_COLORS, s: palette.whisker }
  }

  // ------------------------------------------------------------ particles

  function spawnParticle(
    sprite: ItemSpriteName,
    x: number,
    y: number,
    opts: Partial<Omit<Particle, 'sprite' | 'x' | 'y' | 'age'>> = {},
  ): void {
    if (particles.length >= 64) particles.shift()
    particles.push({
      sprite,
      x,
      y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? -3,
      gravity: opts.gravity ?? 0,
      age: 0,
      life: opts.life ?? 0.9,
      wobble: opts.wobble ?? 0,
      wobbleSpeed: opts.wobbleSpeed ?? 0,
      phase: opts.phase ?? Math.random() * Math.PI * 2,
    })
  }

  function spawnHeart(x: number, y: number, big = true): void {
    spawnParticle(big ? 'heart' : 'heartSmall', x, y, {
      vx: (Math.random() - 0.5) * 2.4,
      vy: -(3.4 + Math.random() * 2.6),
      life: 1.0 + Math.random() * 0.5,
      wobble: 1.3,
      wobbleSpeed: 4 + Math.random() * 2,
    })
  }

  function spawnHearts(count = 3): void {
    for (let i = 0; i < count; i += 1) {
      spawnHeart(9 + Math.random() * 22, 21 + Math.random() * 5, Math.random() < 0.6)
    }
  }

  function spawnSpark(x = CENTER_X, y = 16): void {
    spawnParticle('spark', x + (Math.random() - 0.5) * 6, y + (Math.random() - 0.5) * 4, {
      vx: (Math.random() - 0.5) * 3,
      vy: -(0.8 + Math.random() * 1.8),
      life: 0.5 + Math.random() * 0.3,
    })
  }

  function spawnSparks(count: number, x = CENTER_X, y = 15): void {
    for (let i = 0; i < count; i += 1) spawnSpark(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 8)
  }

  function spawnStarBurst(): void {
    for (let i = 0; i < 3; i += 1) {
      spawnParticle('star', 10 + Math.random() * 20, 14 + Math.random() * 8, {
        vx: (Math.random() - 0.5) * 4,
        vy: -(1.5 + Math.random() * 2),
        life: 0.75 + Math.random() * 0.3,
      })
    }
  }

  function spawnCrumbBurst(): void {
    for (let i = 0; i < 6; i += 1) {
      const angle = Math.random() * Math.PI * 2
      spawnParticle('crumb', 20, 27, {
        vx: Math.cos(angle) * (3 + Math.random() * 5),
        vy: Math.sin(angle) * 3 - 2.5,
        gravity: 22,
        life: 0.55 + Math.random() * 0.25,
      })
    }
  }

  function spawnPuffs(count: number, x = 20, y = 24): void {
    for (let i = 0; i < count; i += 1) {
      const dir = i % 2 === 0 ? -1 : 1
      spawnParticle('puff', x + dir * (3 + Math.random() * 4), y + (Math.random() - 0.5) * 8, {
        vx: dir * (2.5 + Math.random() * 3.5),
        vy: -(0.8 + Math.random() * 1.8),
        life: 0.5 + Math.random() * 0.25,
      })
    }
  }

  function spawnZ(): void {
    spawnParticle('z', 29 + Math.random() * 3, 9 + Math.random() * 2, {
      vx: 2.2 + Math.random() * 0.8,
      vy: -3.4,
      life: 1.7,
      wobble: 0.8,
      wobbleSpeed: 3.2,
    })
  }

  // ------------------------------------------------------------ trick state

  function nextFromDeck(): CatTrick {
    if (trickDeck.length === 0) {
      const next: CatTrick[] = [...CAT_TRICKS]
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1))
        const a = next[i]
        const b = next[j]
        if (a !== undefined && b !== undefined) {
          next[i] = b
          next[j] = a
        }
      }
      if (next.length > 1 && next[0] === lastTrick) {
        const first = next[0]
        const second = next[1]
        if (first !== undefined && second !== undefined) {
          next[0] = second
          next[1] = first
        }
      }
      trickDeck = next
    }
    const picked = trickDeck.shift()
    return picked ?? 'hearts'
  }

  function initTrick(kind: CatTrick): TrickRun {
    const tr: TrickRun = { kind, age: 0, duration: TRICK_DURATION[kind], flags: 0 }
    if (reduced) return tr
    // Ear perk + steady gaze before every trick so it reads as a reaction.
    twitchUntil = time + 0.18
    twitchDir = Math.random() < 0.5 ? -1 : 1
    tiltUntil = 0
    sighUntil = 0
    doubleBlinkAt = 0
    switch (kind) {
      case 'hearts':
        spawnHearts(3)
        hopSpring.vel += 10
        break
      case 'fish':
        tr.fish = { x: 43, y: 12, pokedAt: -10 }
        break
      case 'yarn':
        tr.yarn = { x: 2, y: -6, vx: 10, vy: 14, pokedAt: -10 }
        break
      case 'butterfly':
        tr.butterfly = { x: -4, y: 6, pokedAt: -10 }
        break
      case 'laser':
        tr.dot = { x: 20, y: 25, visible: true, pokedAt: -10 }
        break
      case 'paw':
        tr.paw = { x: 9, y: 39, pokedAt: -10 }
        break
      case 'star':
        spawnSparks(2, 20, 14)
        break
      default:
        break
    }
    return tr
  }

  function trickFace(tr: TrickRun): Partial<CatFace> {
    const age = tr.age
    switch (tr.kind) {
      case 'hearts':
        return age < 1.5
          ? { eyes: 'heart', mouth: 'open', brows: 'none' }
          : { eyes: 'happy', mouth: 'smile', brows: 'none' }
      case 'fish':
        if (age < 1.15) return { eyes: 'wide', mouth: age >= 0.95 ? 'chomp' : 'o', brows: 'raised' }
        if (age < 2.1) return { eyes: 'happy', mouth: 'smile', brows: 'none' }
        return { eyes: 'open', mouth: 'smile', brows: 'none' }
      case 'yarn':
        if (age < 1.15) return { eyes: 'wide', mouth: 'o', brows: 'raised' }
        if (age < 1.85) return { eyes: 'happy', mouth: 'open', brows: 'none' }
        return { eyes: 'open', mouth: 'smile', brows: 'none' }
      case 'butterfly':
        if (age < 2.6) return { eyes: 'wide', mouth: 'o', brows: 'raised' }
        return { eyes: 'happy', mouth: 'open', brows: 'none' }
      case 'blep':
        return { eyes: 'open', mouth: 'blep', brows: 'none' }
      case 'yawn':
        if (age < 1.75) return { eyes: 'blink', mouth: 'yawn', brows: 'none' }
        if (age < 2.3) return { eyes: 'shock', mouth: 'o', brows: 'raised' }
        return { eyes: 'blink', mouth: 'smile', brows: 'none' }
      case 'sneeze':
        if (age < 0.55) return { eyes: 'half', mouth: 'flat', brows: 'focus' }
        if (age < 0.95) return { eyes: 'blink', mouth: 'o', brows: 'none' }
        if (age < 1.5) return { eyes: 'shock', mouth: 'o', brows: 'raised' }
        return { eyes: 'blink', mouth: 'smile', brows: 'none' }
      case 'laser':
        if (age < 1.7) return { eyes: 'wide', mouth: 'o', brows: 'raised' }
        if (age < 2.05) return { eyes: 'blink', mouth: 'chomp', brows: 'none' }
        if (age < 2.6) return { eyes: 'open', mouth: 'flat', brows: 'raised' }
        return { eyes: 'open', mouth: 'smile', brows: 'none' }
      case 'paw':
        return { eyes: 'happy', mouth: 'open', brows: 'none' }
      case 'star':
        return { eyes: 'star', mouth: 'open', brows: 'raised' }
      default:
        return {}
    }
  }

  function lookAt(ix: number, iy: number): [number, number] {
    return [
      clamp(Math.round((ix - CENTER_X) / 5.5), -2, 2),
      clamp(Math.round((iy - CENTER_X) / 7), -1, 1),
    ]
  }

  function trickLook(tr: TrickRun): [number, number] | null {
    const age = tr.age
    switch (tr.kind) {
      case 'fish':
        return age < 1.15 && tr.fish ? lookAt(tr.fish.x + 6, tr.fish.y + 3) : null
      case 'yarn':
        return tr.yarn && tr.yarn.x < 42 && age < 2.5
          ? lookAt(tr.yarn.x + 4, tr.yarn.y + 3.5)
          : null
      case 'butterfly':
        return tr.butterfly && age < 2.95
          ? lookAt(tr.butterfly.x + 3.5, tr.butterfly.y + 3.5)
          : null
      case 'laser':
        if (age < 1.7 && tr.dot?.visible) return lookAt(tr.dot.x + 2, tr.dot.y + 2)
        if (age >= 2.05 && age < 2.6) {
          return [clamp(Math.round(Math.sin((age - 2.05) * 9) * 2), -2, 2), 0]
        }
        return null
      case 'paw':
        return tr.paw && age < 1.8 ? lookAt(tr.paw.x + 4.5, tr.paw.y + 3.5) : null
      default:
        return null
    }
  }

  function trickShear(tr: TrickRun): number | null {
    const age = tr.age
    switch (tr.kind) {
      case 'fish':
        return tr.fish ? clamp((tr.fish.x - CENTER_X) / 14, -1, 1) * 1.1 : null
      case 'yarn':
        return tr.yarn ? clamp((tr.yarn.x - CENTER_X) / 16, -1, 1) * 1.1 : null
      case 'butterfly':
        return tr.butterfly ? clamp((tr.butterfly.x - CENTER_X) / 14, -1, 1) : null
      case 'laser':
        return tr.dot && age < 1.7
          ? clamp((tr.dot.x - CENTER_X) / 14, -1, 1) * 1.1
          : null
      case 'hearts':
        return Math.sin(age * 8.5) * 0.35
      case 'blep':
        return Math.sin(age * 6) * 0.35
      case 'yawn':
        return -0.35 + Math.sin(age * 1.8) * 0.2
      case 'sneeze':
        return age < 0.55 ? Math.sin(age * 46) * 0.16 : null
      case 'paw':
        return Math.sin(age * 8) * 0.35
      case 'star':
        return Math.sin(age * 5) * 0.28
      default:
        return null
    }
  }

  // ------------------------------------------------------------ trick updates

  function updateTrick(dt: number): void {
    const tr = activeTrick
    if (!tr) return
    tr.age += dt
    const beat = (bit: number, at: number): boolean => {
      const maskBit = 1 << bit
      if (tr.age >= at && !(tr.flags & maskBit)) {
        tr.flags |= maskBit
        return true
      }
      return false
    }

    switch (tr.kind) {
      case 'hearts': {
        if (beat(0, 0.45)) spawnHearts(2)
        if (beat(1, 1.0)) {
          spawnHearts(1)
          spawnSparks(2, CENTER_X, 14)
        }
        break
      }
      case 'fish': {
        const f = tr.fish
        if (!f) break
        if (tr.age < 0.75) {
          const t = easeOut(tr.age / 0.75)
          f.x = 43 + (29.5 - 43) * t
          f.y = 13 + (17 - 13) * t - Math.sin(clamp(tr.age / 0.75, 0, 1) * Math.PI) * 4
        } else if (tr.age < 0.95) {
          f.x = 29.5
          f.y = 17 + Math.sin(tr.age * 7) * 0.8
        } else if (tr.age < 1.15) {
          const t = (tr.age - 0.95) / 0.2
          f.x = 29.5 + (19.5 - 29.5) * t
          f.y = 17 + (26.5 - 17) * t
        } else if (beat(0, 1.15)) {
          spawnCrumbBurst()
          spawnHeart(24, 25, false)
          spawnSpark(20, 27)
          squashSpring.vel += 2.4
          hopSpring.vel += 18
        }
        break
      }
      case 'yarn': {
        const y = tr.yarn
        if (!y) break
        if (tr.age < 2.7) {
          y.vy += 60 * dt
          y.x += y.vx * dt
          y.y += y.vy * dt
          if (y.y > 33) {
            y.y = 33
            y.vy = -Math.abs(y.vy) * 0.72
            y.vx *= 0.94
            if (Math.abs(y.vy) < 3) y.vy = 0
          }
        }
        if (beat(0, 1.15)) {
          tr.paw = { x: y.x - 4.5, y: 39, pokedAt: -10 }
          y.vx = Math.max(y.vx, 10) + 11
          y.vy = -19
          hopSpring.vel += 16
          squashSpring.vel += 1.4
          spawnSpark(y.x + 4, y.y - 2)
        }
        if (tr.paw) {
          const pa = clamp((tr.age - 1.15) / 0.5, 0, 1)
          tr.paw.y = 39 - Math.sin(pa * Math.PI) * 8
        }
        break
      }
      case 'butterfly': {
        const b = tr.butterfly
        if (!b) break
        if (tr.age < 0.35) {
          const t = easeOut(tr.age / 0.35)
          b.x = -4 + (8 - -4) * t
          b.y = 6 + (13 - 6) * t + Math.sin(tr.age * 18) * 0.5
        } else if (tr.age < 2.1) {
          const t = (tr.age - 0.35) / 1.75
          const a = -Math.PI * 0.92 + t * Math.PI * 0.84
          b.x = CENTER_X + Math.cos(a) * 14
          b.y = 15 + Math.sin(a) * 6.5 + Math.sin(tr.age * 20) * 0.5
        } else if (tr.age < 2.6) {
          const t = easeInOut((tr.age - 2.1) / 0.5)
          const startX = CENTER_X + Math.cos(-Math.PI * 0.08) * 14
          const startY = 15 + Math.sin(-Math.PI * 0.08) * 6.5
          b.x = startX + (26.5 - startX) * t
          b.y = startY + (7.5 - startY) * t
        } else {
          const t = clamp((tr.age - 2.6) / 0.8, 0, 1)
          b.x = 26.5 + 20 * t * t
          b.y = 7.5 - 12 * t * t - Math.sin(t * Math.PI) * 2 + Math.sin(tr.age * 22) * 0.5
        }
        if (beat(0, 1.2)) {
          hopSpring.vel += 20
          squashSpring.vel += 1.2
        }
        if (beat(1, 2.1)) spawnSpark(b.x + 3, b.y)
        if (beat(2, 2.6)) {
          spawnSpark(b.x + 3, b.y)
          spawnSpark(b.x + 7, b.y - 2)
        }
        break
      }
      case 'blep': {
        if (beat(0, 0.25)) spawnSpark(31, 12)
        if (beat(1, 1.0)) spawnSpark(9, 14)
        break
      }
      case 'yawn': {
        if (beat(0, 0.6)) spawnZ()
        if (beat(1, 1.25)) spawnZ()
        if (beat(2, 1.75)) {
          hopSpring.vel += 16
          squashSpring.vel += 2.4
          spawnParticle('exclaim', 31, 6, { vy: -1.2, life: 0.9 })
          spawnSpark(30, 10)
        }
        break
      }
      case 'sneeze': {
        if (beat(0, 0.25)) spawnParticle('puff', 33, 24, { vx: 1.4, vy: -1.2, life: 0.5 })
        if (beat(1, 0.44)) spawnParticle('puff', 31, 25, { vx: 1.2, vy: -1.0, life: 0.45 })
        if (beat(2, 0.55)) {
          spawnPuffs(6, CENTER_X, 25)
          squashSpring.vel += 3.2
          hopSpring.vel -= 0
          slideSpring.vel += 12
          spawnSpark(CENTER_X, 22)
        }
        if (beat(3, 0.92)) {
          spawnParticle('exclaim', 30, 6, { vy: -1.2, life: 0.9 })
        }
        break
      }
      case 'laser': {
        const d = tr.dot
        if (!d) break
        if (tr.age < 1.7) {
          d.visible = true
          d.x = CENTER_X + Math.sin(tr.age * 3.4) * 13
          d.y = 16 + Math.cos(tr.age * 2.6) * 9
        } else {
          d.visible = false
        }
        if (beat(0, 1.7)) {
          hopSpring.vel += 44
          squashSpring.vel += 2.2
          d.visible = false
          spawnSparks(4, d.x + 2, d.y + 2)
          spawnParticle('star', d.x, d.y, { vy: -2.5, life: 0.6 })
        }
        break
      }
      case 'paw': {
        const p = tr.paw
        if (!p) break
        if (tr.age < 1.4) {
          const t = easeOut(tr.age / 0.35)
          p.y = 39 - t * 9
          p.x = 9 + (tr.age > 0.35 ? Math.sin((tr.age - 0.35) * 9) * 1.8 : 0)
        } else {
          const t = easeInOut((tr.age - 1.4) / 0.35)
          p.y = 30 + t * 9
          p.x = 9
        }
        if (beat(0, 0.35)) {
          hopSpring.vel += 22
          squashSpring.vel += 1.6
        }
        if (beat(1, 0.6)) spawnSpark(p.x + 2, p.y - 2)
        if (beat(2, 0.95)) {
          hopSpring.vel += 22
          squashSpring.vel += 1.6
          spawnStarBurst()
        }
        break
      }
      case 'star': {
        if (beat(0, 0.9)) {
          hopSpring.vel += 42
          squashSpring.vel += 2.2
          spawnHearts(2)
          spawnSparks(4, CENTER_X, 14)
          spawnStarBurst()
        }
        break
      }
      default:
        break
    }

    if (tr.age >= tr.duration) {
      activeTrick = null
    }
  }

  function updateParticles(dt: number): void {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]
      if (!p) continue
      p.age += dt
      if (p.age >= p.life) {
        particles.splice(i, 1)
        continue
      }
      const wobble = p.wobble !== 0 ? Math.sin(p.age * p.wobbleSpeed + p.phase) * p.wobble : 0
      p.x += (p.vx + wobble) * dt
      p.y += p.vy * dt
      p.vy += p.gravity * dt
    }
  }

  // ------------------------------------------------------------ mood helpers

  function resetMoodTimers(): void {
    zTimer = 0.55
    tearTimer = 0.7
    sparkTimer = 1.4
    questionTimer = 1.8
    hopTimer = 0.25
    scribbleTimer = 0.1
    fidgetTimer = 2.6 + Math.random() * 3.2
    doubleBlinkAt = 0
    tiltUntil = 0
    sighUntil = 0
    lookUntil = 0
    lookTargetX = 0
    lookTargetY = 0
    nextLookAt = time + 0.9 + Math.random() * 1.4
  }

  function enterMood(next: CatMood): void {
    resetMoodTimers()
    if (reduced || destroyed) return
    if (next === 'shocked') {
      slideSpring.vel += 26
      squashSpring.vel += 0.8
      spawnParticle('exclaim', 31, 5, { vy: -1.2, life: 0.9 })
    } else if (next === 'celebrating') {
      hopSpring.vel += 34
      squashSpring.vel += 1.4
      spawnHearts(2)
      spawnSparks(3, CENTER_X, 13)
    } else if (next === 'sad') {
      hopSpring.value = 0
    } else if (next === 'curious') {
      twitchUntil = time + 0.2
      twitchDir = 1
      tiltStart = time
      tiltUntil = time + 0.55
      tiltDir = 1
      hopSpring.vel += 7
    } else if (next === 'thinking') {
      tiltStart = time
      tiltUntil = time + 0.5
      tiltDir = -1
      squashSpring.vel += 0.6
    } else if (next === 'smug') {
      squashSpring.vel += 1.0
    } else if (next === 'peek') {
      tiltStart = time
      tiltUntil = time + 0.45
      tiltDir = 1
    }
  }

  function playFidget(): void {
    const roll = Math.random()
    if (roll < 0.27) {
      twitchUntil = time + 0.16
      twitchDir = Math.random() < 0.5 ? -1 : 1
    } else if (roll < 0.46) {
      tiltStart = time
      tiltUntil = time + 0.7
      tiltDir = Math.random() < 0.5 ? -1 : 1
    } else if (roll < 0.62) {
      hopSpring.vel += 6 + Math.random() * 4
      squashSpring.vel += 0.45
    } else if (roll < 0.78) {
      doubleBlinkAt = time + 0.04
    } else if (roll < 0.9) {
      lookTargetX = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.4)
      lookTargetY = Math.random() < 0.5 ? 0 : (Math.random() < 0.5 ? -1 : 1) * 0.45
      lookUntil = time + 0.75 + Math.random() * 0.55
      nextLookAt = lookUntil + 1.0 + Math.random() * 1.8
    } else {
      sighUntil = time + 0.9
    }
  }

  function updateMoodAmbient(dt: number): void {
    const tr = activeTrick
    if (mood === 'sleepy') {
      zTimer -= dt
      if (zTimer <= 0) {
        zTimer = 1.4
        spawnZ()
      }
    } else if (mood === 'sad') {
      tearTimer -= dt
      if (tearTimer <= 0) {
        tearTimer = 1.9
        spawnParticle('tear', 28, 23, { vy: 4.2, gravity: 16, life: 0.95 })
      }
    } else if (mood === 'celebrating') {
      hopTimer -= dt
      if (hopTimer <= 0) {
        hopTimer = 0.72
        hopSpring.vel += 40
        squashSpring.vel += 1.6
        spawnHearts(1)
        spawnSparks(2, CENTER_X, 12)
        if (Math.random() < 0.5) spawnStarBurst()
      }
    } else if (mood === 'smug') {
      sparkTimer -= dt
      if (sparkTimer <= 0) {
        sparkTimer = 2.7
        spawnSpark(31, 12)
      }
    } else if (mood === 'curious') {
      questionTimer -= dt
      if (questionTimer <= 0) {
        questionTimer = 3.0
        spawnParticle('question', 32, 5, { vx: 0.5, vy: -1.4, life: 1.1 })
      }
    } else if (mood === 'creating') {
      scribbleTimer -= dt
      if (scribbleTimer <= 0) {
        scribbleTimer = 0.28
        const py = 16 + Math.sin(time * 3.1) * 1.6
        spawnParticle('spark', 34 + Math.random() * 2.5, py + 12 + Math.random() * 1.5, {
          vx: 0.6 + Math.random() * 1.2,
          vy: -(0.5 + Math.random()),
          life: 0.45 + Math.random() * 0.25,
        })
        if (Math.random() < 0.18) spawnParticle('star', 33, 11, { vy: -1.2, life: 0.6 })
      }
    }
    // Keep idle cycles alive: occasional ear flick, tilt, hop, double blink,
    // glance or sigh. Trick timelines own the body while they run.
    const calm = !tr && (mood === 'idle' || mood === 'curious' || mood === 'peek' || mood === 'thinking' || mood === 'creating' || mood === 'smug')
    if (calm) {
      fidgetTimer -= dt
      if (fidgetTimer <= 0) {
        fidgetTimer = 3.2 + Math.random() * 4.2
        playFidget()
      }
    }
  }

  // ------------------------------------------------------------ face + pose

  function computeFace(): CatFace {
    const base = BASE_FACES[mood]
    const trick = activeTrick ? trickFace(activeTrick) : null
    let eyes: CatEyes = trick?.eyes ?? base.eyes
    const mouth: CatMouth = trick?.mouth ?? base.mouth
    const brows: CatBrows = trick?.brows ?? base.brows

    let lookX: number
    let lookY: number
    const tLook = activeTrick ? trickLook(activeTrick) : null
    if (tLook) {
      lookX = tLook[0]
      lookY = tLook[1]
    } else if (base.look) {
      lookX = base.look[0]
      lookY = base.look[1]
    } else if (mood === 'smug') {
      lookX = clamp(Math.round(gazeX * 1.4), -1, 1)
      lookY = clamp(Math.round(gazeY * 0.9), -1, 1)
    } else if (mood === 'peek' && !(track && pointerActive && hasFinePointer())) {
      lookX = 1
      lookY = 0
    } else {
      lookX = clamp(Math.round(gazeX * 2.3), -2, 2)
      lookY = clamp(Math.round(gazeY * 1.6), -1, 1)
    }

    if (time < blinkUntil && (eyes === 'open' || eyes === 'wide' || eyes === 'sad')) {
      eyes = 'blink'
    }
    return { eyes, mouth, brows, lookX, lookY }
  }

  // ------------------------------------------------------------ drawing

  function resizeCanvas(): void {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
    const cssWidth = canvas.clientWidth || canvas.clientHeight || 0
    if (cssWidth <= 0) return
    const target = Math.max(GRID, Math.round(cssWidth * dpr))
    if (canvas.width !== target || canvas.height !== target) {
      canvas.width = target
      canvas.height = target
    }
  }

  function drawTrickItems(colors: Record<string, string>, tr: TrickRun): void {
    const age = tr.age
    switch (tr.kind) {
      case 'fish': {
        const f = tr.fish
        if (!f || age >= 1.15) break
        const since = age - f.pokedAt
        const poked = since >= 0 && since < 0.45
        const yOff = poked ? -Math.abs(Math.sin(since * 16)) * 1.6 : 0
        paintSprite(sink, ITEM_SPRITES.fish, f.x, f.y + yOff, colors)
        break
      }
      case 'yarn': {
        const y = tr.yarn
        if (!y) break
        const since = age - y.pokedAt
        const poked = since >= 0 && since < 0.45
        const yOff = poked ? -Math.abs(Math.sin(since * 16)) * 1.4 : 0
        paintSprite(sink, ITEM_SPRITES.yarn, y.x, y.y + yOff, colors)
        if (tr.paw && age > 1.13 && age < 1.7) paintPaw(sink, palette, tr.paw.x, tr.paw.y)
        break
      }
      case 'butterfly': {
        const b = tr.butterfly
        if (!b) break
        const since = age - b.pokedAt
        const poked = since >= 0 && since < 0.6
        const rate = poked ? 26 : age >= 2.1 && age < 2.6 ? 5 : 13
        const open = Math.floor(time * rate) % 2 === 0
        paintSprite(
          sink,
          open ? ITEM_SPRITES.butterflyOpen : ITEM_SPRITES.butterflyHalf,
          b.x,
          b.y,
          colors,
        )
        break
      }
      case 'laser': {
        const d = tr.dot
        if (!d || !d.visible) break
        const since = age - d.pokedAt
        const poked = since >= 0 && since < 0.3
        const yOff = poked ? -Math.abs(Math.sin(since * 22)) * 1.5 : 0
        paintSprite(sink, ITEM_SPRITES.dot, d.x, d.y + yOff, colors)
        break
      }
      case 'paw': {
        const p = tr.paw
        if (!p) break
        paintPaw(sink, palette, p.x, p.y)
        break
      }
      case 'star': {
        if (age < 2.1) {
          const alpha = clamp(Math.min(age / 0.2, (2.1 - age) / 0.3), 0, 1)
          for (let i = 0; i < 3; i += 1) {
            const angle = time * 4.2 + (i * Math.PI * 2) / 3
            const sx = CENTER_X + Math.cos(angle) * 14
            const sy = 16 + Math.sin(angle) * 6
            paintSprite(sink, ITEM_SPRITES.spark, sx, sy, colors, { alpha })
          }
        }
        break
      }
      default:
        break
    }
  }

  function drawExtras(): void {
    const colors = itemColors()
    if (mood === 'thinking' || mood === 'creating') {
      paintBubble(
        sink,
        palette,
        colors,
        27,
        1,
        mood === 'thinking' ? 'dots' : 'idea',
        time,
      )
    }
    if (mood === 'creating') {
      const py = Math.round(16 + Math.sin(time * 3.1) * 1.6)
      const px = Math.round(33 + Math.sin(time * 2.2) * 0.8)
      paintSprite(sink, ITEM_SPRITES.pencil, px, py, colors)
    }
    if (activeTrick) drawTrickItems(colors, activeTrick)
    for (const p of particles) {
      const fadeIn = Math.min(1, p.age / 0.07)
      const fadeOut = Math.min(1, (p.life - p.age) / 0.22)
      const alpha = clamp(Math.min(fadeIn, fadeOut), 0, 1)
      if (alpha <= 0) continue
      paintSprite(sink, ITEM_SPRITES[p.sprite], p.x, p.y, colors, { alpha })
    }
  }

  function drawFrame(face: CatFace, catPose: CatPose, pose: FramePose, extras: boolean): void {
    const size = canvas.width
    if (!ctx || !bufferCtx || size === 0) return

    pixels.fill(0)
    paintCatFace(sink, palette, face, catPose)
    if (extras) drawExtras()
    bufferCtx.putImageData(imageData, 0, 0)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.imageSmoothingEnabled = false

    const unit = size / GRID

    // ground shadow: shrinks and fades while hopping, follows horizontal lean
    const hopNorm = clamp(pose.shadowHop / 3, 0, 1)
    const shadowWidth = 15 - hopNorm * 5
    const shadowAlpha = 0.14 * (1 - hopNorm * 0.55)
    const shadowX = CENTER_X + pose.offsetX
    ctx.fillStyle = isDark
      ? `rgba(4, 2, 10, ${shadowAlpha.toFixed(3)})`
      : `rgba(58, 34, 51, ${shadowAlpha.toFixed(3)})`
    const shadowTop = Math.round(SHADOW_Y * unit)
    const shadowRow = Math.max(1, Math.round(unit))
    ctx.fillRect(
      Math.round((shadowX - shadowWidth / 2 + 1.5) * unit),
      shadowTop,
      Math.round((shadowWidth - 3) * unit),
      shadowRow,
    )
    ctx.fillRect(
      Math.round((shadowX - shadowWidth / 2) * unit),
      shadowTop + shadowRow,
      Math.round(shadowWidth * unit),
      shadowRow,
    )

    // breathing / hop / squash anchored at the bottom of the face
    const anchorX = CENTER_X * unit
    const anchorY = ANCHOR_Y * unit
    ctx.save()
    ctx.translate(anchorX + pose.offsetX * unit, anchorY - pose.lift * unit)
    ctx.scale(pose.sx, pose.sy)
    ctx.translate(-anchorX, -anchorY)
    ctx.drawImage(buffer, 0, 0, size, size)
    ctx.restore()
  }

  function renderStatic(): void {
    resizeCanvas()
    const face = computeFace()
    const finalFace: CatFace = reducedTrickFace ? { ...face, ...reducedTrickFace } : face
    drawFrame(finalFace, NEUTRAL_CAT_POSE, NEUTRAL_FRAME_POSE, true)
  }

  // ------------------------------------------------------------ frame tick

  function pickIdleLook(): void {
    if (Math.random() < 0.26) return
    lookTargetX = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5)
    lookTargetY =
      Math.random() < 0.5 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.35)
    lookUntil = time + 0.65 + Math.random() * 1.05
    nextLookAt = lookUntil + 0.9 + Math.random() * 1.9
  }

  function updateGaze(dt: number): void {
    if (pointerSeq !== lastPointerSeq) {
      lastPointerSeq = pointerSeq
      if (pointerActive) pointerLastActiveAt = time
    }
    let targetX = 0
    let targetY = 0
    const pointerFresh =
      track && pointerActive && hasFinePointer() && !reduced && time - pointerLastActiveAt < 1.5
    if (pointerFresh) {
      // Read layout only when the pointer moved or after a short staleness window.
      if (rectDirty || cachedRectSeq !== pointerSeq || time - cachedRectAt > 0.5) {
        const rect = canvas.getBoundingClientRect()
        cachedRect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        cachedRectSeq = pointerSeq
        cachedRectAt = time
        rectDirty = false
      }
      if (cachedRect.width > 0) {
        const dx = pointerX - (cachedRect.left + cachedRect.width / 2)
        const dy = pointerY - (cachedRect.top + cachedRect.height / 2)
        const reach = Math.max(230, cachedRect.width * 2.3)
        targetX = clamp(dx / reach, -1, 1)
        targetY = clamp(dy / reach, -1, 1)
      }
      if (lookUntil !== 0 || lookTargetX !== 0 || lookTargetY !== 0) {
        lookTargetX = 0
        lookTargetY = 0
        lookUntil = 0
        nextLookAt = time + 1.0
      }
    } else if (time < lookUntil) {
      targetX = lookTargetX
      targetY = lookTargetY
    } else if (time >= nextLookAt) {
      lookTargetX = 0
      lookTargetY = 0
      nextLookAt = time + 1.8 + Math.random() * 2.4
      pickIdleLook()
    }
    const k = 1 - Math.exp(-dt * (pointerFresh ? 11 : 9))
    gazeX += (targetX - gazeX) * k
    gazeY += (targetY - gazeY) * k
    // Eyes lead, head follows: a slight lag makes the tilt read as weight.
    const hk = 1 - Math.exp(-dt * 5.5)
    headX += (gazeX - headX) * hk
  }

  function tick(dt: number): void {
    if (destroyed) return
    time += dt
    updateGaze(dt)
    updateParticles(dt)
    updateMoodAmbient(dt)
    if (activeTrick) updateTrick(dt)

    // blink scheduling: cadence follows the mood, sometimes a quick double
    if (mood !== 'sleepy') {
      blinkTimer -= dt
      if (blinkTimer <= 0) {
        blinkUntil = time + 0.13
        const factor =
          mood === 'smug'
            ? 1.3
            : mood === 'shocked'
              ? 0.55
              : mood === 'curious' || mood === 'creating'
                ? 0.85
                : mood === 'sad'
                  ? 1.2
                  : 1
        blinkTimer = (2.3 + Math.random() * 2.6) * factor
        if (Math.random() < 0.2) doubleBlinkAt = time + 0.29
      }
    }
    if (doubleBlinkAt > 0 && time >= doubleBlinkAt) {
      doubleBlinkAt = 0
      if (!activeTrick && mood !== 'sleepy') blinkUntil = time + 0.12
    }

    // spring physics
    const previousHop = hopSpring.value
    stepSpring(hopSpring, dt)
    stepSpring(squashSpring, dt)
    stepSpring(slideSpring, dt)
    if (previousHop > 0.2 && hopSpring.value <= 0 && hopSpring.vel < 0) {
      squashSpring.vel += Math.min(3.4, Math.abs(hopSpring.vel) * 0.05)
    }

    const tr = activeTrick
    let targetShear = headX * 0.78
    let breatheSpeed = 1.65
    let breatheAmp = 0.016
    let extraLift = 0
    let droopTarget = 0
    let extraOffsetX = 0

    switch (mood) {
      case 'curious':
        targetShear = headX * 1.18
        breatheSpeed = 2.0
        breatheAmp = 0.014
        break
      case 'thinking':
        targetShear = Math.sin(time * 1.1) * 0.55
        breatheSpeed = 1.15
        breatheAmp = 0.012
        extraLift = Math.sin(time * 1.1) * 0.25
        break
      case 'creating':
        targetShear = 0.85 + Math.sin(time * 2.0) * 0.25
        breatheSpeed = 2.1
        breatheAmp = 0.015
        extraLift = Math.sin(time * 4.2) * 0.2
        break
      case 'celebrating':
        targetShear = Math.sin(time * 8) * 0.3
        breatheSpeed = 2.8
        breatheAmp = 0.01
        break
      case 'smug':
        targetShear = -0.35 + headX * 0.4
        breatheSpeed = 1.3
        breatheAmp = 0.015
        break
      case 'shocked':
        targetShear = Math.sin(time * 34) * 0.1
        extraOffsetX = Math.sin(time * 34) * 0.35
        breatheSpeed = 6
        breatheAmp = 0.006
        break
      case 'sleepy':
        targetShear = -0.25
        droopTarget = 0.7
        breatheSpeed = 0.95
        breatheAmp = 0.034
        break
      case 'sad':
        targetShear = -0.35 + Math.sin(time * 1.2) * 0.12
        droopTarget = 0.8
        breatheSpeed = 1.2
        breatheAmp = 0.014
        break
      case 'peek':
        targetShear = headX * 0.6 + Math.sin(time * 1.5) * 0.25
        breatheSpeed = 1.8
        breatheAmp = 0.016
        break
      case 'idle':
      default:
        break
    }

    let tilt = 0
    if (time < tiltUntil) {
      const span = Math.max(0.001, tiltUntil - tiltStart)
      tilt = Math.sin(clamp((time - tiltStart) / span, 0, 1) * Math.PI) * tiltDir
    }
    if (!tr && tilt !== 0) targetShear += tilt * 0.68

    if (tr) {
      const tShear = trickShear(tr)
      if (tShear !== null) targetShear = tShear
      if (tr.kind === 'yawn' && tr.age < 1.75) extraLift += 0.5
    }

    const droopK = 1 - Math.exp(-dt * 6)
    droopValue += (droopTarget - droopValue) * droopK
    const droop = droopValue

    if (time < sighUntil) {
      breatheAmp *= 1.5
      extraLift += 0.16
    }

    const twitching = time < twitchUntil
    const earTwitch = twitching ? twitchDir : 0
    const xShift = Math.round(headX * (mood === 'smug' ? 0.4 : 0.9))

    const phase = time * breatheSpeed + breathPhase
    const breath = Math.sin(phase) + 0.16 * Math.sin(phase * 2 + 0.6)
    const squash = clamp(squashSpring.value, -1.2, 1.5)
    const sy = 1 - squash * 0.14 + breath * breatheAmp
    const sx = 1 + squash * 0.12 - breath * breatheAmp * 0.55

    const hop = Math.max(0, hopSpring.value)
    const bob = Math.sin(phase) * 0.22
    const lift = hop + extraLift - droop + bob
    const offsetX = slideSpring.value + extraOffsetX

    drawFrame(
      computeFace(),
      { shear: targetShear, xShift, earTwitch },
      { lift, offsetX, sx, sy, shadowHop: hop },
      true,
    )
  }

  // ------------------------------------------------------------ lifecycle

  function syncLoop(): void {
    const shouldRun = !destroyed && !reduced && visible
    if (shouldRun && !unsubscribeTicker) {
      unsubscribeTicker = addTicker(tick)
    } else if (!shouldRun && unsubscribeTicker) {
      unsubscribeTicker()
      unsubscribeTicker = null
      renderStatic()
    }
  }

  function onVisibility(entries: IntersectionObserverEntry[]): void {
    const entry = entries[entries.length - 1]
    if (!entry) return
    visible = entry.isIntersecting
    syncLoop()
    if (!visible) renderStatic()
  }

  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(onVisibility, { rootMargin: '48px' })
    intersectionObserver.observe(canvas)
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      resizeCanvas()
      rectDirty = true
      if (reduced || !unsubscribeTicker) renderStatic()
    })
    resizeObserver.observe(canvas)
  }
  const onWindowResize = (): void => {
    resizeCanvas()
    rectDirty = true
    if (reduced || !unsubscribeTicker) renderStatic()
  }
  if (typeof window !== 'undefined') window.addEventListener('resize', onWindowResize)
  resizeCanvas()

  unsubscribeTheme = subscribeCatTheme((dark) => {
    isDark = dark
    palette = dark ? CAT_PALETTES.dark : CAT_PALETTES.light
    if (reduced || !unsubscribeTicker) renderStatic()
  })

  if (reduced) {
    renderStatic()
  } else {
    enterMood(mood)
    syncLoop()
  }

  // ------------------------------------------------------------ controller

  function showReducedTrick(kind: CatTrick): void {
    if (reducedTimer !== null) window.clearTimeout(reducedTimer)
    const probe: TrickRun = {
      kind,
      age: TRICK_REDUCED_AGE[kind],
      duration: TRICK_DURATION[kind],
      flags: 0,
    }
    reducedTrickFace = trickFace(probe)
    renderStatic()
    reducedTimer = window.setTimeout(() => {
      reducedTimer = null
      reducedTrickFace = null
      if (!destroyed) renderStatic()
    }, 1400)
  }

  function trick(kind?: CatTrick): CatTrick | null {
    if (destroyed) return null
    const picked = kind ?? nextFromDeck()
    lastTrick = picked
    if (reduced) {
      showReducedTrick(picked)
      return picked
    }
    activeTrick = initTrick(picked)
    return picked
  }

  function hitTest(tr: TrickRun, gx: number, gy: number): boolean {
    const inside = (x: number, y: number, w: number, h: number): boolean =>
      gx >= x - 1 && gx <= x + w + 1 && gy >= y - 1 && gy <= y + h + 1
    switch (tr.kind) {
      case 'fish': {
        const f = tr.fish
        return Boolean(f && tr.age < 1.05 && inside(f.x, f.y, 12, 6))
      }
      case 'yarn': {
        const y = tr.yarn
        return Boolean(y && tr.age < 2.5 && inside(y.x, y.y, 8, 7))
      }
      case 'butterfly': {
        const b = tr.butterfly
        return Boolean(b && tr.age < 3.0 && inside(b.x, b.y, 7, 7))
      }
      case 'laser': {
        const d = tr.dot
        return Boolean(d && d.visible && inside(d.x, d.y, 4, 4))
      }
      case 'paw': {
        const p = tr.paw
        return Boolean(p && tr.age < 1.5 && inside(p.x, p.y, PAW_SIZE.width, PAW_SIZE.height))
      }
      default:
        return false
    }
  }

  function pokeItem(tr: TrickRun): void {
    switch (tr.kind) {
      case 'fish':
        if (tr.fish) {
          tr.fish.pokedAt = tr.age
          spawnSpark(tr.fish.x + 6, tr.fish.y + 2)
          spawnHeart(tr.fish.x + 8, tr.fish.y, false)
          hopSpring.vel += 14
        }
        break
      case 'yarn':
        if (tr.yarn) {
          tr.yarn.pokedAt = tr.age
          tr.yarn.vy = -15
          tr.yarn.vx += 4
          spawnSpark(tr.yarn.x + 4, tr.yarn.y)
          hopSpring.vel += 14
        }
        break
      case 'butterfly':
        if (tr.butterfly) {
          tr.butterfly.pokedAt = tr.age
          spawnSpark(tr.butterfly.x + 3, tr.butterfly.y)
          spawnSpark(tr.butterfly.x + 7, tr.butterfly.y + 2)
          hopSpring.vel += 12
        }
        break
      case 'laser':
        if (tr.dot) {
          tr.dot.pokedAt = tr.age
          spawnSpark(tr.dot.x + 2, tr.dot.y)
          squashSpring.vel += 1.6
        }
        break
      case 'paw':
        if (tr.paw) {
          tr.paw.pokedAt = tr.age
          spawnHeart(tr.paw.x + 4, tr.paw.y, false)
          hopSpring.vel += 16
        }
        break
      default:
        break
    }
  }

  function interact(clientX?: number, clientY?: number): CatTrick | null {
    if (destroyed) return null
    if (!reduced && activeTrick && clientX !== undefined && clientY !== undefined) {
      const rect = canvas.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        const gx = ((clientX - rect.left) / rect.width) * GRID
        const gy = ((clientY - rect.top) / rect.height) * GRID
        if (hitTest(activeTrick, gx, gy)) {
          pokeItem(activeTrick)
          return null
        }
      }
    }
    return trick()
  }

  function setMood(next: CatMood): void {
    if (next === mood) return
    mood = next
    enterMood(next)
    if (reduced) renderStatic()
  }

  return {
    setMood,
    setTrack(next: boolean) {
      if (next === track) return
      track = next
      if (next) bindPointer()
    },
    setReduced(next: boolean) {
      if (next === reduced) return
      reduced = next
      if (next) {
        activeTrick = null
        reducedTrickFace = null
        if (reducedTimer !== null) {
          window.clearTimeout(reducedTimer)
          reducedTimer = null
        }
        particles = []
        hopSpring.value = 0
        hopSpring.vel = 0
        squashSpring.value = 0
        squashSpring.vel = 0
        slideSpring.value = 0
        slideSpring.vel = 0
        gazeX = 0
        gazeY = 0
        headX = 0
        droopValue = 0
        lookTargetX = 0
        lookTargetY = 0
        lookUntil = 0
        nextLookAt = 0
        lastPointerSeq = -1
        pointerLastActiveAt = -100
        doubleBlinkAt = 0
        tiltUntil = 0
        sighUntil = 0
        blinkUntil = 0
        twitchUntil = 0
        rectDirty = true
      }
      syncLoop()
      if (next) renderStatic()
    },
    trick,
    interact,
    destroy() {
      destroyed = true
      unsubscribeTicker?.()
      unsubscribeTicker = null
      intersectionObserver?.disconnect()
      resizeObserver?.disconnect()
      unsubscribeTheme?.()
      unsubscribeTheme = null
      if (reducedTimer !== null) window.clearTimeout(reducedTimer)
      if (typeof window !== 'undefined') window.removeEventListener('resize', onWindowResize)
    },
  }
}
