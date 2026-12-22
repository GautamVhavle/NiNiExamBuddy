// src/lib/sawaal/engine.ts, Sawaal the paper-sheet ghost renderer: shared
// 60 fps clock, cursor-following eyes, paper sway, breathing, blinking, a
// boingy question-mark dot, mood behaviours (sleepy Zzz, sad tear, dizzy
// sparks) and poke reactions that pop tiny question marks. Pauses offscreen
// and renders one calm frame under reduced motion.
import { isDarkDocument, subscribeCatTheme } from '@/lib/nini-cat/palette'
import {
  drawPattern,
  HEART_PATTERN,
  SPARK_PATTERN,
  TEAR_PATTERN,
  Z_PATTERN,
  type PixelSink,
} from '@/lib/pixel-buddies/paint'
import {
  paintSawaal,
  SAWAAL_ANCHOR_Y,
  SAWAAL_CANVAS,
  SAWAAL_CENTER_X,
  SAWAAL_SHADOW_Y,
} from './mask'
import { SAWAAL_PALETTES } from './palette'
import type {
  SawaalController,
  SawaalEyes,
  SawaalFace,
  SawaalMood,
  SawaalOptions,
  SawaalPalette,
  SawaalReaction,
} from './types'

const GRID = SAWAAL_CANVAS
const CENTER_X = SAWAAL_CENTER_X
const ANCHOR_Y = SAWAAL_ANCHOR_Y
const SHADOW_Y = SAWAAL_SHADOW_Y

const MINI_Q_PATTERN = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'] as const
const SHOCK_PATTERN = ['.##.', '.##.', '.##.', '.##.', '....', '.##.'] as const
const CONFETTI_PATTERN = ['##', '##'] as const

const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value

// ---------------------------------------------------------------- mood faces

type MoodFace = {
  eyes: SawaalEyes
  look?: readonly [number, number]
}

const MOOD_FACE: Record<SawaalMood, MoodFace> = {
  idle: { eyes: 'open' },
  curious: { eyes: 'wide' },
  thinking: { eyes: 'open', look: [2, -1] },
  celebrating: { eyes: 'happy' },
  shocked: { eyes: 'wide' },
  sleepy: { eyes: 'blink' },
  sad: { eyes: 'sad', look: [0, 1] },
}

const REACTION_DURATION: Record<SawaalReaction, number> = {
  poke: 0.55,
  hop: 0.6,
  wobble: 0.65,
  nod: 0.55,
  shake: 0.55,
  dizzy: 1.5,
  celebrate: 1.35,
  blink: 0.14,
}

function reactionFace(kind: SawaalReaction, age: number): MoodFace | null {
  switch (kind) {
    case 'poke':
      if (age < 0.16) return { eyes: 'wide', look: [0, 0] }
      if (age < 0.44) return { eyes: 'heart', look: [0, 0] }
      return { eyes: 'happy', look: [0, 0] }
    case 'hop':
      return { eyes: 'wide', look: [0, 0] }
    case 'wobble':
      return { eyes: 'open', look: [0, 0] }
    case 'nod':
      return { eyes: 'happy', look: [0, 0] }
    case 'shake':
      return { eyes: 'wide', look: [0, 0] }
    case 'dizzy':
      return { eyes: 'dizzy', look: [0, 0] }
    case 'celebrate':
      return { eyes: 'happy', look: [0, 0] }
    case 'blink':
      return null
  }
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

// ---------------------------------------------------------------- particles

type ParticleKind = 'spark' | 'heart' | 'mini-q' | 'z' | 'tear' | 'confetti'

type Particle = {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  gravity: number
  wobble: number
  wobbleSpeed: number
  phase: number
  color?: string
}

type ReactionState = {
  kind: SawaalReaction
  age: number
  duration: number
  flag: boolean
}

type FramePose = {
  lift: number
  offsetX: number
  shear: number
  questionShear: number
  dotLift: number
  sx: number
  sy: number
  shadowHop: number
}

const NEUTRAL_FRAME_POSE: FramePose = {
  lift: 0,
  offsetX: 0,
  shear: 0,
  questionShear: 0,
  dotLift: 0,
  sx: 1,
  sy: 1,
  shadowHop: 0,
}

/** How far each gaze axis nudges the 5×6 eye boxes in grid cells. */
const lookFromGaze = (value: number): number => Math.round(clamp(value, -1, 1) * 2)

function drawGlyph(
  sink: PixelSink,
  pattern: readonly string[],
  cx: number,
  cy: number,
  fill: string,
  outline: string,
  alpha = 1,
): void {
  const height = pattern.length
  const width = pattern[0]?.length ?? 0
  const left = Math.round(cx - width / 2)
  const top = Math.round(cy - height / 2)
  for (let row = 0; row < height; row += 1) {
    const line = pattern[row] ?? ''
    for (let col = 0; col < width; col += 1) {
      if (line[col] === '#') sink.set(left + col + 1, top + row + 1, outline, alpha * 0.9)
    }
  }
  for (let row = 0; row < height; row += 1) {
    const line = pattern[row] ?? ''
    for (let col = 0; col < width; col += 1) {
      if (line[col] === '#') sink.set(left + col, top + row, fill, alpha)
    }
  }
}

/**
 * Creates an interactive Sawaal renderer bound to a square canvas. The canvas
 * fills its parent; the engine keeps its own DPR-aware backing store.
 */
export function createSawaal(options: SawaalOptions): SawaalController {
  const canvas = options.canvas
  const ctx = canvas.getContext('2d')
  const buffer = document.createElement('canvas')
  buffer.width = GRID
  buffer.height = GRID
  const bufferCtx = buffer.getContext('2d')
  const imageData = bufferCtx?.createImageData(GRID, GRID) ?? new ImageData(GRID, GRID)
  const pixels = new Uint32Array(imageData.data.buffer)

  let mood: SawaalMood = options.mood ?? 'idle'
  let track = options.track ?? true
  let reduced = options.reduced ?? false
  let palette: SawaalPalette = isDarkDocument()
    ? SAWAAL_PALETTES.dark
    : SAWAAL_PALETTES.light
  let time = 0
  let destroyed = false
  let visible = true

  let unsubscribeTicker: (() => void) | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let resizeObserver: ResizeObserver | null = null
  let unsubscribeTheme: (() => void) | null = null

  let gazeX = 0
  let gazeY = 0
  let headX = 0
  let pointerLastActiveAt = -100
  let lastPointerSeq = -1
  let lookTargetX = 0
  let lookTargetY = 0
  let lookUntil = 0
  let nextLookAt = 0.8 + Math.random() * 1.6
  let blinkTimer = 2.2 + Math.random() * 2.2
  let doubleBlinkAt = 0
  let blinkUntil = 0
  let fidgetTimer = 2.8 + Math.random() * 3.2
  let dotTimer = 2.4 + Math.random() * 2.6
  let tearTimer = 0.5
  let droopValue = 0
  const bobPhase = Math.random() * Math.PI * 2
  let moodClock = 0
  let sleepClock = 0
  let lastPoke = 0
  const pokeTimes: number[] = []

  let reaction: ReactionState | null = null
  let particles: Particle[] = []

  const hopSpring = makeSpring(205, 10.5)
  const squashSpring = makeSpring(330, 15)
  const skewSpring = makeSpring(230, 11)
  const slideSpring = makeSpring(240, 12)
  const dotSpring = makeSpring(170, 8.5)
  const questionSpring = makeSpring(150, 9)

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

  // ------------------------------------------------------------ particles

  function spawnParticle(
    kind: ParticleKind,
    x: number,
    y: number,
    opts: Partial<Omit<Particle, 'kind' | 'x' | 'y' | 'age'>> = {},
  ): void {
    if (particles.length >= 48) particles.shift()
    particles.push({
      kind,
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
      color: opts.color,
    })
  }

  function spawnMiniQ(): void {
    const side = Math.random() < 0.5 ? -1 : 1
    spawnParticle('mini-q', CENTER_X + side * (5 + Math.random() * 4), 7 + Math.random() * 3, {
      vx: side * (0.5 + Math.random() * 0.7),
      vy: -(2.2 + Math.random() * 1.3),
      life: 0.9 + Math.random() * 0.4,
      wobble: 1.6,
      wobbleSpeed: 3.2 + Math.random() * 2.4,
    })
  }

  function spawnSpark(x = CENTER_X, y = 8, color?: string): void {
    const tone = color ?? palette.foldYellow
    spawnParticle('spark', x + (Math.random() - 0.5) * 6, y + (Math.random() - 0.5) * 4, {
      vx: (Math.random() - 0.5) * 3.2,
      vy: -(1.6 + Math.random() * 2),
      life: 0.5 + Math.random() * 0.3,
      color: tone,
    })
  }

  function spawnBurst(strength: number): void {
    const sparks = Math.max(1, Math.round(3 * strength))
    for (let i = 0; i < sparks; i += 1) {
      const tone = i % 2 === 0 ? palette.foldYellow : palette.foldPink
      spawnSpark(CENTER_X + (Math.random() - 0.5) * 20, 6 + Math.random() * 5, tone)
    }
    const confetti = Math.max(2, Math.round(4 * strength))
    const confettiColors = [palette.foldYellow, palette.foldPink, palette.rule]
    for (let i = 0; i < confetti; i += 1) {
      spawnParticle('confetti', CENTER_X + (Math.random() * 16 - 8), 7 + Math.random() * 4, {
        vx: (Math.random() - 0.5) * 32,
        vy: -(7 + Math.random() * 9),
        gravity: 58,
        life: 0.65 + Math.random() * 0.3,
        color: confettiColors[i % confettiColors.length] as string,
      })
    }
    spawnMiniQ()
  }

  function spawnPokeBurst(): void {
    spawnMiniQ()
    spawnMiniQ()
    spawnSpark(CENTER_X - 8, 9)
    spawnSpark(CENTER_X + 8, 9)
    spawnParticle('heart', CENTER_X + (Math.random() - 0.5) * 8, 16, {
      vx: (Math.random() - 0.5) * 1.6,
      vy: -(2.6 + Math.random() * 1.2),
      life: 0.65,
      wobble: 1.1,
      wobbleSpeed: 4,
      color: palette.heart,
    })
  }

  function spawnZ(): void {
    spawnParticle('z', 40 + Math.random() * 2, 11 + Math.random() * 2, {
      vx: 2 + Math.random() * 0.6,
      vy: -2.6,
      life: 1.7,
      wobble: 0.8,
      wobbleSpeed: 3.2,
    })
  }

  function spawnTear(): void {
    spawnParticle('tear', 32, 25, {
      vx: 0.4,
      vy: 1.4,
      gravity: 11,
      life: 0.55,
    })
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
      p.x += p.vx * dt + Math.sin(p.age * p.wobbleSpeed + p.phase) * p.wobble * dt
      p.y += p.vy * dt
      p.vy += p.gravity * dt
    }
  }

  // ------------------------------------------------------------ reactions

  function startReaction(kind: SawaalReaction): void {
    if (reduced || destroyed) return
    reaction = { kind, age: 0, duration: REACTION_DURATION[kind], flag: false }
    switch (kind) {
      case 'poke':
        squashSpring.vel += 5.2
        hopSpring.vel += 30
        dotSpring.vel += 20
        questionSpring.vel += (Math.random() < 0.5 ? -1 : 1) * 13
        spawnPokeBurst()
        break
      case 'hop':
        squashSpring.vel += 2.6
        hopSpring.vel += 34
        dotSpring.vel += 14
        break
      case 'wobble':
        skewSpring.vel += 14
        questionSpring.vel += 11
        break
      case 'nod':
        squashSpring.vel += 5.5
        dotSpring.vel += 12
        break
      case 'shake':
        slideSpring.vel += 36
        questionSpring.vel += 9
        break
      case 'dizzy':
        squashSpring.vel += 1.5
        break
      case 'celebrate':
        squashSpring.vel += 3
        hopSpring.vel += 32
        dotSpring.vel += 18
        questionSpring.vel += 10
        spawnBurst(1)
        break
      case 'blink':
        break
    }
  }

  function poke(): SawaalReaction {
    const now = typeof performance !== 'undefined' ? performance.now() / 1000 : time
    if (now - lastPoke > 1.6) pokeTimes.length = 0
    lastPoke = now
    pokeTimes.push(now)
    while (pokeTimes.length > 0 && now - (pokeTimes[0] ?? 0) > 1.6) pokeTimes.shift()
    if (pokeTimes.length >= 5) {
      pokeTimes.length = 0
      startReaction('dizzy')
      return 'dizzy'
    }
    startReaction('poke')
    return 'poke'
  }

  // ------------------------------------------------------------ state

  function setMood(next: SawaalMood): void {
    if (next === mood) return
    mood = next
    moodClock = 0
    sleepClock = 0
    fidgetTimer = 2.6 + Math.random() * 3.2
    dotTimer = 2.2 + Math.random() * 2.4
    doubleBlinkAt = 0
    lookUntil = 0
    lookTargetX = 0
    lookTargetY = 0
    nextLookAt = time + 0.9 + Math.random() * 1.4
    if (next === 'celebrating') {
      moodClock = 0.45
    } else if (next === 'sleepy') {
      sleepClock = 0.5
    } else if (!reduced) {
      if (next === 'curious') {
        hopSpring.vel += 8
        squashSpring.vel += 0.6
        dotSpring.vel += 12
        questionSpring.vel += 7
      } else if (next === 'thinking') {
        skewSpring.vel += 3
        questionSpring.vel += 6
      } else if (next === 'shocked') {
        slideSpring.vel += 26
        questionSpring.vel += -9
      } else if (next === 'sad') {
        tearTimer = 0.35
      }
    }
    if (reduced) renderStatic()
  }

  function updateGaze(dt: number): void {
    if (pointerSeq !== lastPointerSeq) {
      lastPointerSeq = pointerSeq
      if (pointerActive) pointerLastActiveAt = time
    }
    let targetX = 0
    let targetY = 0
    const pointerFresh = track && pointerActive && hasFinePointer() && time - pointerLastActiveAt < 1.5
    if (pointerFresh) {
      const rect = canvas.getBoundingClientRect()
      if (rect.width > 0) {
        const dx = pointerX - (rect.left + rect.width / 2)
        const dy = pointerY - (rect.top + rect.height / 2)
        const reach = Math.max(170, rect.width * 2.3)
        targetX = clamp(dx / reach, -1, 1)
        targetY = clamp(dy / reach, -1, 1)
      }
      if (lookUntil !== 0 || lookTargetX !== 0 || lookTargetY !== 0) {
        lookTargetX = 0
        lookTargetY = 0
        lookUntil = 0
        nextLookAt = time + 0.9
      }
    } else if (time < lookUntil) {
      targetX = lookTargetX
      targetY = lookTargetY
    } else if (time >= nextLookAt) {
      lookTargetX = 0
      lookTargetY = 0
      nextLookAt = time + 1.7 + Math.random() * 2.4
      if (Math.random() < 0.62) {
        lookTargetX = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5)
        lookTargetY =
          Math.random() < 0.55
            ? 0
            : (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.35)
        lookUntil = time + 0.6 + Math.random() * 0.9
        nextLookAt = lookUntil + 1.0 + Math.random() * 1.8
      }
    }
    const k = 1 - Math.exp(-dt * 10)
    gazeX += (targetX - gazeX) * k
    gazeY += (targetY - gazeY) * k
    const hk = 1 - Math.exp(-dt * 5.5)
    headX += (gazeX - headX) * hk
  }

  function playFidget(): void {
    const roll = Math.random()
    if (mood === 'sad') {
      squashSpring.vel += 0.8
      return
    }
    if (mood === 'thinking') {
      if (roll < 0.45) questionSpring.vel += (Math.random() < 0.5 ? -1 : 1) * 6
      else if (roll < 0.75) skewSpring.vel += (Math.random() < 0.5 ? -1 : 1) * 3
      else doubleBlinkAt = time + 0.03
      return
    }
    if (roll < 0.2) {
      hopSpring.vel += 10 + Math.random() * 4
      squashSpring.vel += 0.6
    } else if (roll < 0.38) {
      skewSpring.vel += (Math.random() < 0.5 ? -1 : 1) * (3.4 + Math.random() * 1.5)
    } else if (roll < 0.56) {
      dotSpring.vel += 11
    } else if (roll < 0.72) {
      questionSpring.vel += (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 2)
    } else if (roll < 0.86) {
      doubleBlinkAt = time + 0.03
    } else {
      lookTargetX = Math.random() < 0.5 ? -1 : 1
      lookTargetY = Math.random() < 0.4 ? -0.6 : 0
      lookUntil = time + 0.8 + Math.random() * 0.4
      nextLookAt = lookUntil + 1.2 + Math.random() * 1.6
    }
  }

  function currentFace(): SawaalFace {
    const base = MOOD_FACE[mood]
    let eyes: SawaalEyes = base.eyes
    let lookX = base.look ? Math.round(base.look[0]) : lookFromGaze(gazeX)
    let lookY = base.look ? Math.round(base.look[1]) : Math.round(gazeY)

    if (time < blinkUntil && (eyes === 'open' || eyes === 'wide' || eyes === 'sad')) {
      eyes = 'blink'
    }

    if (reaction) {
      if (reaction.kind === 'blink') {
        eyes = 'blink'
      } else {
        const rx = reactionFace(reaction.kind, reaction.age)
        if (rx) {
          eyes = rx.eyes
          lookX = rx.look ? Math.round(rx.look[0]) : 0
          lookY = rx.look ? Math.round(rx.look[1]) : 0
        }
      }
    }
    return { eyes, lookX, lookY }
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

  function drawExtras(): void {
    if (mood === 'shocked' && !reaction) {
      drawGlyph(sink, SHOCK_PATTERN, CENTER_X + 13, 8, palette.foldPink, palette.outline)
    }
    if (reaction?.kind === 'dizzy') {
      for (let i = 0; i < 3; i += 1) {
        const angle = time * 7 + (i * Math.PI * 2) / 3
        const x = CENTER_X + Math.cos(angle) * 11
        const y = 11 + Math.sin(angle) * 3
        drawPattern(
          sink,
          SPARK_PATTERN,
          x,
          y,
          i % 2 === 0 ? palette.foldYellow : palette.foldPink,
        )
      }
    }

    for (const p of particles) {
      const fade = clamp((p.life - p.age) / 0.25, 0, 1)
      if (fade <= 0) continue
      switch (p.kind) {
        case 'spark':
          drawPattern(sink, SPARK_PATTERN, p.x, p.y, p.color ?? palette.foldYellow, fade)
          break
        case 'heart':
          drawPattern(sink, HEART_PATTERN, p.x, p.y, p.color ?? palette.heart, fade)
          break
        case 'z':
          drawPattern(sink, Z_PATTERN, p.x, p.y, palette.zzz, fade)
          break
        case 'tear':
          drawPattern(sink, TEAR_PATTERN, p.x, p.y, palette.tear, fade)
          break
        case 'confetti':
          drawPattern(sink, CONFETTI_PATTERN, p.x, p.y, p.color ?? palette.foldYellow, fade)
          break
        case 'mini-q':
          drawGlyph(sink, MINI_Q_PATTERN, p.x, p.y, palette.foldYellow, palette.outline, fade)
          break
      }
    }
  }

  function drawFrame(face: SawaalFace, pose: FramePose, extras: boolean): void {
    resizeCanvas()
    const size = canvas.width
    if (!ctx || !bufferCtx || size === 0) return

    pixels.fill(0)
    paintSawaal(sink, palette, face, {
      shear: pose.shear,
      xShift: 0,
      questionShear: pose.questionShear,
      dotLift: pose.dotLift,
    })
    if (extras) drawExtras()
    bufferCtx.putImageData(imageData, 0, 0)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.imageSmoothingEnabled = false

    const unit = size / GRID

    const hopNorm = clamp(pose.shadowHop / 4, 0, 1)
    const shadowWidth = 20 - hopNorm * 7
    const shadowAlpha = 0.12 * (1 - hopNorm * 0.55)
    const shadowX = CENTER_X + pose.offsetX
    ctx.fillStyle = `rgba(22, 26, 51, ${shadowAlpha.toFixed(3)})`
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
    const base = MOOD_FACE[mood]
    drawFrame(
      {
        eyes: base.eyes,
        lookX: base.look ? Math.round(base.look[0]) : 0,
        lookY: base.look ? Math.round(base.look[1]) : 0,
      },
      NEUTRAL_FRAME_POSE,
      false,
    )
  }

  // ------------------------------------------------------------ frame tick

  function tick(dt: number): void {
    if (destroyed) return
    time += dt
    updateGaze(dt)
    updateParticles(dt)

    if (mood !== 'sleepy' && mood !== 'celebrating' && (!reaction || reaction.kind === 'blink')) {
      blinkTimer -= dt
      if (blinkTimer <= 0) {
        blinkUntil = time + 0.13
        const factor =
          mood === 'curious' ? 0.8 : mood === 'thinking' ? 1.15 : mood === 'sad' ? 1.3 : 1
        blinkTimer = (2.3 + Math.random() * 2.7) * factor
        if (Math.random() < 0.2) doubleBlinkAt = time + 0.3
      }
    }
    if (doubleBlinkAt > 0 && time >= doubleBlinkAt) {
      doubleBlinkAt = 0
      if (!reaction && mood !== 'sleepy' && mood !== 'celebrating') blinkUntil = time + 0.12
    }

    if (reaction) {
      reaction.age += dt
      if (reaction.kind === 'nod' && !reaction.flag && reaction.age >= 0.2) {
        reaction.flag = true
        squashSpring.vel += 5
      }
      if (reaction.kind === 'celebrate' && !reaction.flag && reaction.age >= 0.36) {
        reaction.flag = true
        hopSpring.vel += 26
        spawnBurst(0.65)
      }
      if (reaction.age >= reaction.duration) reaction = null
    }

    if (mood === 'celebrating') {
      moodClock += dt
      if (moodClock >= 0.72) {
        moodClock = 0
        hopSpring.vel += 25
        squashSpring.vel += 1.8
        dotSpring.vel += 14
        spawnBurst(0.6)
      }
    } else if (mood === 'sleepy') {
      sleepClock += dt
      if (sleepClock >= 1.05) {
        sleepClock = 0
        spawnZ()
      }
    } else if (mood === 'sad') {
      tearTimer -= dt
      if (tearTimer <= 0) {
        tearTimer = 1.6 + Math.random() * 0.9
        spawnTear()
      }
    }

    const awake = mood === 'idle' || mood === 'curious' || mood === 'thinking'
    if (awake && !reaction) {
      dotTimer -= dt
      if (dotTimer <= 0) {
        dotTimer = 2.8 + Math.random() * 3.2
        dotSpring.vel += 11
      }
    }

    const canFidget =
      mood === 'idle' || mood === 'curious' || mood === 'thinking' || mood === 'sad'
    if (canFidget && !reaction) {
      fidgetTimer -= dt
      if (fidgetTimer <= 0) {
        fidgetTimer = 3.4 + Math.random() * 4.4
        playFidget()
      }
    } else if (reaction) {
      fidgetTimer = Math.max(fidgetTimer, 1.2)
    }

    const previousHop = hopSpring.value
    stepSpring(hopSpring, dt)
    stepSpring(squashSpring, dt)
    stepSpring(skewSpring, dt)
    stepSpring(slideSpring, dt)
    stepSpring(dotSpring, dt)
    stepSpring(questionSpring, dt)
    if (previousHop > 0.2 && hopSpring.value <= 0 && hopSpring.vel < 0) {
      squashSpring.vel += Math.min(4.2, Math.abs(hopSpring.vel) * 0.08)
    }

    let bob = 0
    let breathe = 0
    let leanX = 0
    let extraSkew = 0
    let extraQuestion = 0
    let droopTarget = 0
    switch (mood) {
      case 'idle':
        bob =
          (Math.sin(time * 2.1 + bobPhase) + 0.18 * Math.sin(time * 2.1 + bobPhase - 1.1)) * 0.35
        breathe = Math.sin(time * 2.1 + bobPhase) * 0.012
        leanX = headX * 0.6
        extraSkew = headX * 0.5
        break
      case 'curious':
        bob = Math.sin(time * 2.8 + bobPhase) * 0.4
        breathe = Math.sin(time * 2.8 + bobPhase) * 0.01
        leanX = headX * 1.3
        extraSkew = headX * 0.7
        extraQuestion = Math.sin(time * 1.9 + bobPhase) * 0.7
        break
      case 'thinking':
        bob = Math.sin(time * 1.6 + bobPhase) * 0.35
        breathe = Math.sin(time * 1.6 + bobPhase) * 0.01
        leanX = headX * 0.4
        extraSkew = Math.sin(time * 1.6 + bobPhase) * 0.25 + headX * 0.3
        extraQuestion = Math.sin(time * 1.4 + bobPhase) * 1.4
        break
      case 'sleepy':
        bob = Math.sin(time * 1.25 + bobPhase) * 0.2
        breathe = Math.sin(time * 1.25 + bobPhase) * 0.03
        droopTarget = 0.35
        break
      case 'sad':
        droopTarget = 0.8
        bob = Math.sin(time * 1.4 + bobPhase) * 0.15
        breathe = Math.sin(time * 1.4 + bobPhase) * 0.008
        extraSkew = Math.sin(time * 1.4 + bobPhase) * 0.2 + headX * 0.15
        leanX = headX * 0.2
        break
      case 'celebrating':
        leanX = headX * 0.35
        break
      case 'shocked':
        break
    }
    if (reaction?.kind === 'dizzy') {
      extraSkew += Math.sin(time * 12) * 0.5
    }
    droopValue += (droopTarget - droopValue) * (1 - Math.exp(-dt * 6))

    const hop = Math.max(0, hopSpring.value)
    const lift = hop + bob - droopValue
    const squash = clamp(squashSpring.value, -0.6, 1.6)
    const sx = 1 + squash * 0.17 - breathe * 0.5
    const sy = 1 - squash * 0.19 + breathe
    const offsetX = slideSpring.value + leanX
    const shear = skewSpring.value + extraSkew
    const questionShear = questionSpring.value + extraQuestion + headX * 0.3

    drawFrame(
      currentFace(),
      {
        lift,
        offsetX,
        shear,
        questionShear,
        dotLift: dotSpring.value,
        sx,
        sy,
        shadowHop: hop,
      },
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
      if (reduced || !unsubscribeTicker) renderStatic()
    })
    resizeObserver.observe(canvas)
  }
  const onWindowResize = (): void => {
    if (reduced || !unsubscribeTicker) renderStatic()
  }
  if (typeof window !== 'undefined') window.addEventListener('resize', onWindowResize)

  unsubscribeTheme = subscribeCatTheme((dark) => {
    palette = dark ? SAWAAL_PALETTES.dark : SAWAAL_PALETTES.light
    if (reduced || !unsubscribeTicker) renderStatic()
  })

  if (reduced) renderStatic()
  syncLoop()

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
        reaction = null
        particles = []
        hopSpring.value = 0
        hopSpring.vel = 0
        squashSpring.value = 0
        squashSpring.vel = 0
        skewSpring.value = 0
        skewSpring.vel = 0
        slideSpring.value = 0
        slideSpring.vel = 0
        dotSpring.value = 0
        dotSpring.vel = 0
        questionSpring.value = 0
        questionSpring.vel = 0
        gazeX = 0
        gazeY = 0
        headX = 0
        droopValue = 0
        lookTargetX = 0
        lookTargetY = 0
        lookUntil = 0
        nextLookAt = 0
        doubleBlinkAt = 0
        blinkUntil = 0
        lastPointerSeq = -1
        pointerLastActiveAt = -100
      }
      syncLoop()
      if (next) renderStatic()
    },
    react: startReaction,
    poke,
    destroy() {
      destroyed = true
      unsubscribeTicker?.()
      unsubscribeTicker = null
      unsubscribeTheme?.()
      unsubscribeTheme = null
      intersectionObserver?.disconnect()
      resizeObserver?.disconnect()
      if (typeof window !== 'undefined') window.removeEventListener('resize', onWindowResize)
    },
  }
}
