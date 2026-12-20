import { getPixelDef } from './buddies'
import {
  ART_SIZE,
  ART_X,
  ART_Y,
  CONFETTI_PATTERN,
  drawPattern,
  GRID,
  HEART,
  HEART_PATTERN,
  paintBuddy,
  SPARK_PATTERN,
  SOFT,
  TEAR,
  TEAR_PATTERN,
  Z_PATTERN,
  type PixelSink,
} from './paint'
import type {
  BuddyExpression,
  BuddyLook,
  BuddyMood,
  BuddyReaction,
  PixelCharacterId,
} from './types'

const GROUND_ROW = ART_Y + ART_SIZE - 1
const CENTER_X = GRID / 2
const FEET_Y = ART_Y + ART_SIZE

export type PixelBuddyOptions = {
  body: PixelCharacterId
  canvas: HTMLCanvasElement
  mood?: BuddyMood
  track?: boolean
  /** Wander left/right in its lane with a little trot (kitchen-sink showcase). */
  roam?: boolean
  reduced?: boolean
}

export type PixelBuddyController = {
  setMood(mood: BuddyMood): void
  setTrack(track: boolean): void
  setReduced(reduced: boolean): void
  setBody(body: PixelCharacterId): void
  setRoam(roam: boolean): void
  react(kind: BuddyReaction): void
  /** Returns the reaction that actually played (`dizzy` after five quick taps). */
  poke(): BuddyReaction
  destroy(): void
}

const REACTION_DURATION: Record<BuddyReaction, number> = {
  poke: 0.55,
  hop: 0.6,
  wobble: 0.65,
  nod: 0.55,
  shake: 0.55,
  dizzy: 1.5,
  celebrate: 1.35,
  blink: 0.14,
}

const MOOD_EXPRESSION: Record<BuddyMood, BuddyExpression> = {
  idle: { eyes: 'open', mouth: 'smile' },
  curious: { eyes: 'wide', mouth: 'o' },
  thinking: { eyes: 'open', mouth: 'flat', look: { x: 1, y: -1 } },
  working: { eyes: 'focus', mouth: 'flat' },
  celebrating: { eyes: 'happy', mouth: 'open' },
  sleeping: { eyes: 'sleep', mouth: 'flat' },
  sad: { eyes: 'sad', mouth: 'frown' },
}

function reactionExpression(kind: BuddyReaction, age: number): BuddyExpression | null {
  switch (kind) {
    case 'poke':
      if (age < 0.16) return { eyes: 'wide', mouth: 'o' }
      if (age < 0.44) return { eyes: 'heart', mouth: 'open' }
      return { eyes: 'happy', mouth: 'open' }
    case 'hop':
    case 'wobble':
      return { eyes: 'open', mouth: 'o' }
    case 'nod':
      return { eyes: 'happy', mouth: 'smile' }
    case 'shake':
      return { eyes: 'wide', mouth: 'flat' }
    case 'dizzy':
      return { eyes: 'dizzy', mouth: 'o' }
    case 'celebrate':
      return { eyes: 'happy', mouth: 'open' }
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

const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value

// ---------------------------------------------------------------- particles

type ParticleKind = 'heart' | 'spark' | 'confetti' | 'z'
type Particle = {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  gravity: number
  color?: string
}

type ReactionState = {
  kind: BuddyReaction
  age: number
  duration: number
  flag: boolean
}

type Pose = {
  lift: number
  offsetX: number
  skew: number
  sx: number
  sy: number
  shadowHop: number
}

const lookFromGaze = (value: number): number => (value > 0.32 ? 1 : value < -0.32 ? -1 : 0)

/**
 * Creates an interactive pixel-buddy renderer bound to a square canvas.
 * Motion runs on a shared 60 fps clock, pauses offscreen and stays static
 * under reduced motion.
 */
export function createPixelBuddy(options: PixelBuddyOptions): PixelBuddyController {
  const canvas = options.canvas
  const ctx = canvas.getContext('2d')
  const buffer = document.createElement('canvas')
  buffer.width = GRID
  buffer.height = GRID
  const bufferCtx = buffer.getContext('2d')
  const imageData = bufferCtx?.createImageData(GRID, GRID) ?? new ImageData(GRID, GRID)
  const pixels = new Uint32Array(imageData.data.buffer)

  let def = getPixelDef(options.body)
  let mood: BuddyMood = options.mood ?? 'idle'
  let track = options.track ?? true
  let roam = options.roam ?? false
  let reduced = options.reduced ?? false
  let time = 0
  let destroyed = false
  let visible = true

  let unsubscribe: (() => void) | null = null
  let intersectionObserver: IntersectionObserver | null = null
  let resizeObserver: ResizeObserver | null = null

  let gazeX = 0
  let gazeY = 0
  let headX = 0
  let pointerLastActiveAt = -100
  let lastPointerSeq = -1
  let lookTargetX = 0
  let lookTargetY = 0
  let lookUntil = 0
  let nextLookAt = 0.8 + Math.random() * 1.6
  let blinkTimer = 2.4 + Math.random() * 2.2
  let doubleBlinkAt = 0
  let blinkUntil = 0
  let fidgetTimer = 2.8 + Math.random() * 3.4
  let droopValue = 0
  const bobPhase = Math.random() * Math.PI * 2
  let reaction: ReactionState | null = null
  let moodClock = 0
  let sleepClock = 0
  let roamX = 0
  let roamTargetX = 0
  let roamDelay = 0.4 + Math.random() * 1.6
  let roamMoving = false
  let lastPoke = 0
  const pokeTimes: number[] = []
  let particles: Particle[] = []

  const hopSpring = makeSpring(205, 10)
  const squashSpring = makeSpring(330, 15)
  const skewSpring = makeSpring(230, 11)
  const slideSpring = makeSpring(240, 12)

  bindPointer()

  // ------------------------------------------------------------ pixel buffer

  function putPixel(x: number, y: number, hex: string, alpha = 1): void {
    if (x < 0 || x >= GRID || y < 0 || y >= GRID) return
    const index = y * GRID + x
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
    pixels[index] =
      ((Math.round(outA * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0
  }

  // ------------------------------------------------------------ particles

  function spawnBurst(strength: number): void {
    const palette = def.palette
    const hearts = Math.max(1, Math.round(3 * strength))
    for (let i = 0; i < hearts; i += 1) {
      const x = CENTER_X + (Math.random() * 12 - 6)
      particles.push({
        kind: 'heart',
        x,
        y: ART_Y + 4 + Math.random() * 3,
        vx: (x - CENTER_X) * 1.6 + (Math.random() - 0.5) * 5,
        vy: -(6 + Math.random() * 6),
        age: 0,
        life: 0.7 + Math.random() * 0.3,
        gravity: 0,
        color: HEART,
      })
    }
    const sparks = Math.max(1, Math.round(3 * strength))
    for (let i = 0; i < sparks; i += 1) {
      const x = CENTER_X + (Math.random() * 16 - 8)
      particles.push({
        kind: 'spark',
        x,
        y: ART_Y + 2 + Math.random() * 5,
        vx: (x - CENTER_X) * 1.4,
        vy: -(3.5 + Math.random() * 4.5),
        age: 0,
        life: 0.5 + Math.random() * 0.3,
        gravity: 0,
        color: i % 2 === 0 ? palette.accent : palette.light,
      })
    }
    const confetti = Math.max(2, Math.round(5 * strength))
    const colors = [palette.main, palette.light, palette.accent]
    for (let i = 0; i < confetti; i += 1) {
      particles.push({
        kind: 'confetti',
        x: CENTER_X + (Math.random() * 14 - 7),
        y: ART_Y + 2 + Math.random() * 3,
        vx: (Math.random() - 0.5) * 38,
        vy: -(12 + Math.random() * 12),
        age: 0,
        life: 0.7 + Math.random() * 0.3,
        gravity: 70,
        color: colors[i % colors.length] as string,
      })
    }
  }

  function spawnZ(): void {
    particles.push({
      kind: 'z',
      x: CENTER_X + 5,
      y: ART_Y + 1,
      vx: 2.4,
      vy: -4.2,
      age: 0,
      life: 1.5,
      gravity: 0,
      color: SOFT,
    })
  }

  function spawnPokeHearts(): void {
    for (let i = 0; i < 2; i += 1) {
      const x = CENTER_X + (i === 0 ? -5 : 5) + (Math.random() - 0.5) * 3
      particles.push({
        kind: 'heart',
        x,
        y: ART_Y + 4 + Math.random() * 3,
        vx: (x - CENTER_X) * 1.8,
        vy: -(8 + Math.random() * 4),
        age: 0,
        life: 0.55 + Math.random() * 0.25,
        gravity: 0,
        color: HEART,
      })
    }
    particles.push({
      kind: 'spark',
      x: CENTER_X + (Math.random() - 0.5) * 10,
      y: ART_Y + 3,
      vx: 0,
      vy: -4,
      age: 0,
      life: 0.45,
      gravity: 0,
      color: def.palette.accent,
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
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += p.gravity * dt
    }
  }

  // ------------------------------------------------------------ reactions

  function startReaction(kind: BuddyReaction): void {
    if (reduced || destroyed) return
    reaction = { kind, age: 0, duration: REACTION_DURATION[kind], flag: false }
    switch (kind) {
      case 'poke':
        squashSpring.vel += 5.2
        hopSpring.vel += 42
        spawnPokeHearts()
        break
      case 'hop':
        squashSpring.vel += 2.6
        hopSpring.vel += 58
        break
      case 'wobble':
        skewSpring.vel += 15
        break
      case 'nod':
        squashSpring.vel += 5.5
        break
      case 'shake':
        slideSpring.vel += 52
        break
      case 'dizzy':
        squashSpring.vel += 1.5
        break
      case 'celebrate':
        squashSpring.vel += 3
        hopSpring.vel += 54
        spawnBurst(1)
        break
      case 'blink':
        break
    }
  }

  function poke(): BuddyReaction {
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

  function setMood(next: BuddyMood): void {
    if (next === mood) return
    mood = next
    moodClock = 0
    sleepClock = 0
    fidgetTimer = 2.6 + Math.random() * 3.2
    doubleBlinkAt = 0
    lookUntil = 0
    lookTargetX = 0
    lookTargetY = 0
    nextLookAt = time + 0.9 + Math.random() * 1.4
    if (next === 'celebrating') {
      moodClock = 0.5
      spawnBurst(0.8)
    } else if (next === 'sleeping') {
      sleepClock = 0.55
    } else if (!reduced) {
      // Small acknowledgement so a mood switch reads as a reaction, not a swap.
      if (next === 'curious') {
        hopSpring.vel += 9
        squashSpring.vel += 0.6
        skewSpring.vel += 3
      } else if (next === 'thinking') {
        skewSpring.vel += 4.5
        squashSpring.vel += 0.6
      } else if (next === 'working') {
        squashSpring.vel += 1.6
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
        // Always face the pointer, even far away, so every avatar tracks on desktop.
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
      // Idle look-around keeps every avatar alive on touch screens too.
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
      squashSpring.vel += 1.1
      return
    }
    if (mood === 'working') {
      squashSpring.vel += 1.9 + Math.random() * 0.8
      return
    }
    if (mood === 'thinking') {
      if (roll < 0.5) skewSpring.vel += (Math.random() < 0.5 ? -1 : 1) * 4.5
      else if (roll < 0.8) squashSpring.vel += 1.8
      else doubleBlinkAt = time + 0.03
      return
    }
    if (roll < 0.28) {
      hopSpring.vel += 12 + Math.random() * 6
      squashSpring.vel += 0.8
    } else if (roll < 0.52) {
      skewSpring.vel += (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 2.5)
    } else if (roll < 0.68) {
      squashSpring.vel += 2 + Math.random()
    } else if (roll < 0.82) {
      doubleBlinkAt = time + 0.03
    } else if (roll < 0.94) {
      lookTargetX = Math.random() < 0.5 ? -1 : 1
      lookTargetY = Math.random() < 0.4 ? -0.6 : 0
      lookUntil = time + 0.8 + Math.random() * 0.4
      nextLookAt = lookUntil + 1.2 + Math.random() * 1.6
    } else {
      skewSpring.vel += (Math.random() < 0.5 ? -1 : 1) * 7
    }
  }

  function currentExpression(): BuddyExpression {
    const base = MOOD_EXPRESSION[mood]
    const pointerLook: BuddyLook = { x: lookFromGaze(gazeX), y: lookFromGaze(gazeY) }
    let eyes = base.eyes
    let mouth = base.mouth
    let look: BuddyLook | undefined = base.look ?? pointerLook

    if (time < blinkUntil && (eyes === 'open' || eyes === 'wide' || eyes === 'focus')) {
      eyes = 'blink'
    }

    if (reaction) {
      if (reaction.kind === 'blink') {
        eyes = 'blink'
      } else {
        const rx = reactionExpression(reaction.kind, reaction.age)
        if (rx) {
          eyes = rx.eyes
          mouth = rx.mouth
          look = rx.look ?? { x: 0, y: 0 }
        }
      }
    }
    return { eyes, mouth, look }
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
    // thinking dots
    if (mood === 'thinking') {
      const cycle = (time % 1.8) / 1.8
      const shown = cycle < 0.75 ? Math.min(3, Math.floor(cycle * 5) + 1) : 0
      for (let i = 0; i < shown; i += 1) {
        const x = CENTER_X - 5 + i * 4
        const y = ART_Y - 4
        putPixel(x, y, SOFT)
        putPixel(x + 1, y, SOFT)
        putPixel(x, y + 1, SOFT)
        putPixel(x + 1, y + 1, SOFT)
      }
    }

    // sad teardrop
    if (mood === 'sad') {
      const cycle = (time % 1.7) / 1.7
      if (cycle < 0.95) {
        const progress = cycle / 0.95
        const tearSink: PixelSink = { set: putPixel }
        drawPattern(
          tearSink,
          TEAR_PATTERN,
          ART_X + def.eyeRX + 1,
          ART_Y + def.eyeY + 4 + progress * 3.5,
          TEAR,
          0.95,
        )
      }
    }

    // dizzy orbiting stars
    if (reaction?.kind === 'dizzy') {
      const sink: PixelSink = { set: putPixel }
      for (let i = 0; i < 3; i += 1) {
        const angle = time * 7 + (i * Math.PI * 2) / 3
        const x = CENTER_X + Math.cos(angle) * 11
        const y = ART_Y + 2 + Math.sin(angle) * 3
        drawPattern(sink, SPARK_PATTERN, x, y, i % 2 === 0 ? def.palette.accent : def.palette.light)
      }
    }

    // particles
    const sink: PixelSink = { set: putPixel }
    for (const p of particles) {
      const fade = clamp((p.life - p.age) / 0.25, 0, 1)
      if (fade <= 0) continue
      if (p.kind === 'heart') {
        drawPattern(sink, HEART_PATTERN, p.x, p.y, p.color ?? HEART, fade)
      } else if (p.kind === 'spark') {
        drawPattern(sink, SPARK_PATTERN, p.x, p.y, p.color ?? def.palette.accent, fade)
      } else if (p.kind === 'z') {
        drawPattern(sink, Z_PATTERN, p.x, p.y, p.color ?? SOFT, fade)
      } else {
        drawPattern(sink, CONFETTI_PATTERN, p.x, p.y, p.color ?? def.palette.accent, fade)
      }
    }
  }

  function drawFrame(expr: BuddyExpression, pose: Pose, extras: boolean): void {
    resizeCanvas()
    const size = canvas.width
    if (!ctx || !bufferCtx || size === 0) return

    pixels.fill(0)
    const sink: PixelSink = {
      set(x, y, color, alpha = 1) {
        const shift = Math.round((pose.skew * (GROUND_ROW - y)) / 6)
        putPixel(x + shift, y, color, alpha)
      },
    }
    paintBuddy(sink, def, expr)
    if (extras) drawExtras()
    bufferCtx.putImageData(imageData, 0, 0)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.imageSmoothingEnabled = false

    const unit = size / GRID

    // ground shadow shrinks and fades as the buddy hops, and follows roam/lean
    const hopNorm = clamp(pose.shadowHop / 4, 0, 1)
    const shadowWidth = 16 - hopNorm * 6
    const shadowAlpha = 0.13 * (1 - hopNorm * 0.55)
    const shadowX = CENTER_X + pose.offsetX
    ctx.fillStyle = `rgba(22, 26, 51, ${shadowAlpha.toFixed(3)})`
    const shadowTop = Math.round(FEET_Y * unit)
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
    const anchorY = FEET_Y * unit
    ctx.save()
    ctx.translate(anchorX + pose.offsetX * unit, anchorY - pose.lift * unit)
    ctx.scale(pose.sx, pose.sy)
    ctx.translate(-anchorX, -anchorY)
    ctx.drawImage(buffer, 0, 0, size, size)
    ctx.restore()
  }

  const NEUTRAL_POSE: Pose = { lift: 0, offsetX: 0, skew: 0, sx: 1, sy: 1, shadowHop: 0 }

  function renderStatic(): void {
    const base = MOOD_EXPRESSION[mood]
    drawFrame({ eyes: base.eyes, mouth: base.mouth, look: base.look ?? { x: 0, y: 0 } }, NEUTRAL_POSE, false)
  }

  // ------------------------------------------------------------ frame tick

  function tick(dt: number): void {
    if (destroyed) return
    time += dt
    updateGaze(dt)
    updateParticles(dt)

    // blink scheduling: cadence follows the mood, sometimes a quick double
    if (mood !== 'sleeping' && mood !== 'celebrating' && (!reaction || reaction.kind === 'blink')) {
      blinkTimer -= dt
      if (blinkTimer <= 0) {
        blinkUntil = time + 0.13
        const factor = mood === 'curious' ? 0.8 : mood === 'thinking' ? 1.15 : mood === 'working' ? 0.85 : mood === 'sad' ? 1.3 : 1
        blinkTimer = (2.3 + Math.random() * 2.7) * factor
        if (Math.random() < 0.2) doubleBlinkAt = time + 0.3
      }
    }
    if (doubleBlinkAt > 0 && time >= doubleBlinkAt) {
      doubleBlinkAt = 0
      if (!reaction && mood !== 'sleeping' && mood !== 'celebrating') blinkUntil = time + 0.12
    }

    // reaction timeline
    if (reaction) {
      reaction.age += dt
      if (reaction.kind === 'nod' && !reaction.flag && reaction.age >= 0.2) {
        reaction.flag = true
        squashSpring.vel += 5
      }
      if (reaction.kind === 'celebrate' && !reaction.flag && reaction.age >= 0.36) {
        reaction.flag = true
        hopSpring.vel += 38
        spawnBurst(0.65)
      }
      if (reaction.age >= reaction.duration) reaction = null
    }

    // mood loops
    if (mood === 'celebrating') {
      moodClock += dt
      if (moodClock >= 0.72) {
        moodClock = 0
        hopSpring.vel += 44
        squashSpring.vel += 2.2
        spawnBurst(0.7)
      }
    } else if (mood === 'sleeping') {
      sleepClock += dt
      if (sleepClock >= 1.05) {
        sleepClock = 0
        spawnZ()
      }
    }

    // idle fidgets: tiny hop, weight shift, nod, double blink or glance
    const canFidget =
      mood === 'idle' || mood === 'curious' || mood === 'thinking' || mood === 'working' || mood === 'sad'
    if (canFidget && !reaction) {
      fidgetTimer -= dt
      if (fidgetTimer <= 0) {
        fidgetTimer = 3.6 + Math.random() * 4.6
        playFidget()
      }
    } else if (reaction) {
      fidgetTimer = Math.max(fidgetTimer, 1.2)
    }

    // springs
    const previousHop = hopSpring.value
    stepSpring(hopSpring, dt)
    stepSpring(squashSpring, dt)
    stepSpring(skewSpring, dt)
    stepSpring(slideSpring, dt)
    if (previousHop > 0.25 && hopSpring.value <= 0 && hopSpring.vel < 0) {
      squashSpring.vel += Math.min(4, Math.abs(hopSpring.vel) * 0.055)
    }

    // gentle random wandering inside the lane
    let roamLift = 0
    if (roam && (mood === 'idle' || mood === 'curious')) {
      if (roamMoving) {
        const delta = roamTargetX - roamX
        const step = dt * 2.4
        if (Math.abs(delta) <= step) {
          roamX = roamTargetX
          roamMoving = false
          roamDelay = 0.5 + Math.random() * 1.7
        } else {
          roamX += Math.sign(delta) * step
          roamLift = Math.abs(Math.sin(time * 9)) * 0.45
        }
      } else {
        roamDelay -= dt
        if (roamDelay <= 0) {
          const next = (Math.random() * 2 - 1) * 2.6
          roamTargetX = Math.abs(next - roamX) < 0.7 ? (roamX >= 0 ? -1.9 : 1.9) : next
          roamMoving = true
        }
      }
    } else if (!roam) {
      roamX = 0
      roamMoving = false
    }

    // mood pose offsets
    let bob = 0
    let breathe = 0
    let leanX = 0
    let extraSkew = 0
    let droopTarget = 0
    switch (mood) {
      case 'idle':
        bob = (Math.sin(time * 2.1 + bobPhase) + 0.18 * Math.sin(time * 2.1 + bobPhase - 1.1)) * 0.35
        breathe = Math.sin(time * 2.1 + bobPhase) * 0.012
        leanX = headX * 0.5
        extraSkew = headX * 0.5
        break
      case 'curious':
        bob = Math.sin(time * 2.8 + bobPhase) * 0.3
        breathe = Math.sin(time * 2.8 + bobPhase) * 0.008
        leanX = headX * 1.1
        extraSkew = headX * 0.55
        break
      case 'thinking':
        bob = Math.sin(time * 1.6 + bobPhase) * 0.35
        breathe = Math.sin(time * 1.6 + bobPhase) * 0.01
        leanX = headX * 0.4
        extraSkew = headX * 0.3
        break
      case 'working': {
        const pulse = Math.sin(time * 7 + bobPhase)
        bob = Math.max(0, pulse) * 0.9
        breathe = -pulse * 0.025
        leanX = headX * 0.25
        extraSkew = headX * 0.2
        break
      }
      case 'sleeping':
        bob = Math.sin(time * 1.25 + bobPhase) * 0.2
        breathe = Math.sin(time * 1.25 + bobPhase) * 0.03
        break
      case 'sad':
        droopTarget = 0.8
        bob = Math.sin(time * 1.4 + bobPhase) * 0.15
        breathe = Math.sin(time * 1.4 + bobPhase) * 0.008
        extraSkew = Math.sin(time * 1.4 + bobPhase) * 0.22 + headX * 0.15
        leanX = headX * 0.2
        break
      case 'celebrating':
        leanX = headX * 0.35
        break
    }
    if (reaction?.kind === 'dizzy') {
      extraSkew += Math.sin(time * 12) * 0.55
    }
    droopValue += (droopTarget - droopValue) * (1 - Math.exp(-dt * 6))
    const droop = droopValue

    const hop = Math.max(0, hopSpring.value)
    const lift = hop + bob - droop + roamLift
    const squash = clamp(squashSpring.value, -1.3, 1.7)
    const sx = 1 + squash * 0.24 - breathe * 0.6
    const sy = 1 - squash * 0.27 + breathe
    const offsetX = slideSpring.value + leanX + roamX
    const wobble = skewSpring.value + extraSkew

    drawFrame(
      currentExpression(),
      {
        lift,
        offsetX,
        skew: wobble,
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
    if (shouldRun && !unsubscribe) {
      unsubscribe = addTicker(tick)
    } else if (!shouldRun && unsubscribe) {
      unsubscribe()
      unsubscribe = null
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
      if (reduced || !unsubscribe) renderStatic()
    })
    resizeObserver.observe(canvas)
  }
  const onWindowResize = (): void => {
    if (reduced || !unsubscribe) renderStatic()
  }
  if (typeof window !== 'undefined') window.addEventListener('resize', onWindowResize)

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
        roamX = 0
        roamMoving = false
      }
      syncLoop()
      if (next) renderStatic()
    },
    setBody(next: PixelCharacterId) {
      const nextDef = getPixelDef(next)
      if (nextDef.id === def.id) return
      def = nextDef
      particles = []
      reaction = null
      if (reduced) renderStatic()
    },
    setRoam(next: boolean) {
      if (next === roam) return
      roam = next
      if (!next) {
        roamX = 0
        roamMoving = false
      }
    },
    react: startReaction,
    poke,
    destroy() {
      destroyed = true
      unsubscribe?.()
      unsubscribe = null
      intersectionObserver?.disconnect()
      resizeObserver?.disconnect()
      if (typeof window !== 'undefined') window.removeEventListener('resize', onWindowResize)
    },
  }
}
