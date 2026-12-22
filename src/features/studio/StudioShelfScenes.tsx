// Studio empty-library dioramas: one kind-specific scene per library so an
// empty Games shelf shows NiNi on a controller, Cheat sheets show her swiping
// a highlighter across ruled notes, Visuals show her in a beret painting a
// poster and Flashcards show her peeking over a fanned deck. Presentation
// only: no data access, no new storage keys, token colours, one-shot motion
// (static under reduced motion) and the active cast character swapped in place
// of NiNi whenever settings pick a different default teacher.
import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import type { MascotMood } from '@/components/brand/Mascot'
import { copy } from '@/copy'
import { duration, ease, spring } from '@/lib/motion'
import { CAT_PALETTES, isDarkDocument, subscribeCatTheme } from '@/lib/nini-cat/palette'
import type { CatPalette } from '@/lib/nini-cat/types'
import type { StudioKind } from '@/lib/db'
import { CastAvatar } from '@/features/personas/CastAvatar'
import { flashcardToneAt } from './flashcard-tones'

type SceneProps = {
  reduced: boolean
  /** Non-NiNi active character, or null when NiNi should lead the scene. */
  character: PersonaConfig | null
}

function useCatPalette(): CatPalette {
  return useSyncExternalStore(
    subscribeCatTheme,
    () => (isDarkDocument() ? CAT_PALETTES.dark : CAT_PALETTES.light),
    () => CAT_PALETTES.light,
  )
}

// ---------------------------------------------------------------- pixel bits

type SpriteColors = Record<string, string>

/** `o` outline, `h` fill, `w` shine. 9×8 pixel heart. */
const HEART_ROWS = [
  '.oo...oo.',
  'ohho.ohho',
  'ohwhohhho',
  'ohhhhhhho',
  '.ohhhhho.',
  '..ohhho..',
  '...oho...',
  '....o....',
] as const

const HEART_COLORS: SpriteColors = {
  o: 'text-foreground',
  h: 'text-hl-2',
  w: 'text-paper',
}

/** 7×7 four-point sparkle. */
const SPARK_ROWS = [
  '...o...',
  '..ogo..',
  '.ogwgo.',
  'oggwggo',
  '.ogwgo.',
  '..ogo..',
  '...o...',
] as const

const SPARK_COLORS: SpriteColors = {
  o: 'text-foreground',
  g: 'text-hl-1',
  w: 'text-paper',
}

function buildSpriteRuns(rows: readonly string[], colors: SpriteColors) {
  const runs = new Map<string, string[]>()
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const key = row[x] ?? '.'
      const tone = colors[key]
      if (!tone) {
        x += 1
        continue
      }
      let width = 1
      while (row[x + width] === key) width += 1
      const paths = runs.get(tone) ?? []
      paths.push(`M${x} ${y}h${width}v1h-${width}z`)
      runs.set(tone, paths)
      x += width
    }
  })
  return [...runs.entries()].map(([tone, paths]) => ({ tone, d: paths.join('') }))
}

const HEART_RUNS = buildSpriteRuns(HEART_ROWS, HEART_COLORS)
const SPARK_RUNS = buildSpriteRuns(SPARK_ROWS, SPARK_COLORS)

function PixelSprite({
  runs,
  cols,
  rows,
  className,
}: {
  runs: readonly { tone: string; d: string }[]
  cols: number
  rows: number
  className?: string
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${cols} ${rows}`}
      shapeRendering="crispEdges"
      className={cn('block h-auto', className)}
    >
      {runs.map((run) => (
        <path key={run.tone} d={run.d} className={cn('fill-current', run.tone)} />
      ))}
    </svg>
  )
}

function PixelHeart({ className }: { className?: string }) {
  return <PixelSprite runs={HEART_RUNS} cols={9} rows={8} className={className} />
}

function PixelSpark({ className }: { className?: string }) {
  return <PixelSprite runs={SPARK_RUNS} cols={7} rows={7} className={className} />
}

// ---------------------------------------------------------------- characters

function NiNiHead({ mood, className }: { mood: MascotMood; className?: string }) {
  return (
    <Mascot
      mood={mood}
      size="xl"
      interactive
      className={cn(
        'size-24 rounded-2xl border-0 bg-transparent p-0 shadow-none after:hidden',
        className,
      )}
    />
  )
}

function SceneActor({
  character,
  mood,
  className,
}: {
  character: PersonaConfig | null
  mood: MascotMood
  className?: string
}) {
  if (character) {
    return (
      <CastAvatar
        persona={character}
        className={cn(
          'size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80',
          className,
        )}
      />
    )
  }
  return <NiNiHead mood={mood} className={className} />
}

/** NiNi's ginger paw, outlined like her pixel face and painted from the live cat palette. */
function Paw({ className, flip = false }: { className?: string; flip?: boolean }) {
  const palette = useCatPalette()
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 32 30"
      className={cn('pointer-events-none block h-auto shrink-0', flip && '-scale-x-100', className)}
    >
      <g
        fill={palette.fur}
        stroke={palette.outline}
        strokeWidth={2.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M 5.5 22.5 C 2.8 17.8 4.4 13.4 8.2 12.4 C 8.2 7.2 14.4 5.8 16.4 9.6 C 18.6 5.4 25 6.8 24.6 11.7 C 29.2 11.9 30.6 16.8 27.6 21.2 C 28.6 26.6 22.8 29.4 18.4 27.2 C 14.2 29.6 6.6 28.2 5.5 22.5 Z" />
        <path
          d="M 15.6 10.2 C 15.8 12.4 16.2 13.6 17 14.6 M 22.6 12.2 C 22.2 13.4 21.8 14.4 21.2 15.2"
          fill="none"
          strokeWidth={2.2}
        />
      </g>
      <ellipse cx="16.5" cy="21.5" rx="4.2" ry="3.4" fill={palette.cream} opacity={0.88} />
    </svg>
  )
}

// ---------------------------------------------------------------- shared art

function SceneStage({ kind, children }: { kind: StudioKind; children: ReactNode }) {
  return (
    <div
      data-slot="studio-shelf-scene"
      data-shelf-scene={kind}
      className="@container relative mx-auto h-44 w-full max-w-[17.5rem] min-w-0 select-none"
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative h-44 w-[17.5rem] shrink-0 origin-center @max-[17.5rem]:scale-[0.9]">
          <div
            aria-hidden="true"
            className="absolute inset-x-3 bottom-0 h-2.5 rounded-md border-2 border-foreground/80 bg-sticky shadow-ink"
          />
          {children}
        </div>
      </div>
    </div>
  )
}

const INK_STROKE = 'stroke-foreground/80'

function GamepadArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 160 84"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <g transform="translate(3 4)" className="fill-ink-shadow">
        <rect x="20" y="40" width="30" height="42" rx="15" transform="rotate(24 35 61)" />
        <rect x="110" y="40" width="30" height="42" rx="15" transform="rotate(-24 125 61)" />
        <rect x="12" y="12" width="136" height="52" rx="26" />
      </g>
      <g strokeWidth={3} strokeLinejoin="round" className={INK_STROKE}>
        <rect
          x="20"
          y="40"
          width="30"
          height="42"
          rx="15"
          transform="rotate(24 35 61)"
          className="fill-hl-3"
        />
        <rect
          x="110"
          y="40"
          width="30"
          height="42"
          rx="15"
          transform="rotate(-24 125 61)"
          className="fill-hl-3"
        />
        <rect x="12" y="12" width="136" height="52" rx="26" className="fill-hl-3" />
      </g>
      <path
        d="M 34 21 H 126"
        fill="none"
        strokeLinecap="round"
        strokeWidth={3.5}
        className="stroke-paper/70"
      />
      <g strokeWidth={2.6} strokeLinejoin="round" className={INK_STROKE}>
        <path
          d="M 41 30 h 9 v 8 h 9 v 9 h -9 v 8 h -9 v -8 h -9 v -9 h 9 Z"
          className="fill-hl-1"
        />
        <circle cx="116" cy="30" r="6" className="fill-hl-1" />
        <circle cx="103" cy="42" r="6" className="fill-hl-2" />
        <circle cx="129" cy="42" r="6" className="fill-hl-2" />
        <circle cx="116" cy="54" r="6" className="fill-hl-1" />
        <rect x="73" y="34" width="14" height="6" rx="3" className="fill-paper" />
        <rect x="73" y="46" width="14" height="6" rx="3" className="fill-paper" />
      </g>
      <g className="fill-paper/80">
        <circle cx="114.5" cy="28.5" r="1.6" />
        <circle cx="101.5" cy="40.5" r="1.6" />
        <circle cx="127.5" cy="40.5" r="1.6" />
        <circle cx="114.5" cy="52.5" r="1.6" />
      </g>
    </svg>
  )
}

function HighlighterArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 116 38"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <rect
        x="6"
        y="12"
        width="104"
        height="17"
        rx="8.5"
        transform="translate(3 4)"
        className="fill-ink-shadow"
      />
      <g strokeWidth={2.8} strokeLinejoin="round" className={INK_STROKE}>
        <path d="M 9 20 L 26 13 L 26 27 Z" className="fill-hl-1" />
        <path d="M 9 20 L 15 17.5 L 15 22.5 Z" className="fill-foreground" />
        <rect x="25" y="11" width="52" height="18" rx="4" className="fill-hl-1" />
        <rect x="77" y="10" width="32" height="20" rx="6" className="fill-hl-2" />
      </g>
      <path
        d="M 33 15.5 H 68"
        fill="none"
        strokeLinecap="round"
        strokeWidth={3}
        className="stroke-paper/80"
      />
      <path
        d="M 84 15.5 H 101"
        fill="none"
        strokeLinecap="round"
        strokeWidth={2.6}
        className="stroke-paper/50"
      />
    </svg>
  )
}

function BeretArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 80 40"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <g strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" className={INK_STROKE}>
        <path
          d="M 10 27 C 6 12 24 4 42 5 C 61 6 74 15 70 25 C 67 34 49 35 37 33 C 25 31 14 36 10 27 Z"
          className="fill-ink-shadow"
        />
        <path d="M 42 5 C 42 1 46 0 49 2" fill="none" />
        <path
          d="M 14 26 C 30 31 54 31 68 23"
          fill="none"
          strokeWidth={3}
          className="stroke-hl-2"
        />
      </g>
      <circle cx="40" cy="16" r="2.6" className="fill-hl-1 stroke-foreground/80" strokeWidth={1.8} />
    </svg>
  )
}

function BrushArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 116 36"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <rect
        x="6"
        y="9"
        width="104"
        height="20"
        rx="10"
        transform="translate(3 4)"
        className="fill-ink-shadow"
      />
      <g strokeWidth={2.8} strokeLinejoin="round" strokeLinecap="round" className={INK_STROKE}>
        <path d="M 43 8 C 27 6 13 10 3 18 C 13 26 27 30 43 28 Z" className="fill-paper" />
        <path
          d="M 3 18 C 9 14 16 12.5 24 12 L 24 24 C 16 23.5 9 22 3 18 Z"
          className="fill-hl-2"
        />
        <rect x="42" y="7" width="14" height="22" rx="3" className="fill-hl-3" />
        <rect x="55" y="10" width="57" height="16" rx="8" className="fill-hl-1" />
      </g>
      <path
        d="M 64 14.5 H 102"
        fill="none"
        strokeLinecap="round"
        strokeWidth={3}
        className="stroke-paper/70"
      />
      <circle cx="6" cy="29" r="2.8" className="fill-hl-2 stroke-foreground/80" strokeWidth={1.8} />
    </svg>
  )
}

const PAPERCLIP_PATH =
  'M 22 12 L 22 32 C 22 37 15 37 15 32 L 15 10 C 15 2 26 2 26 10 L 26 30 C 26 40 11 40 11 30 L 11 14'

function PaperclipArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 34 44"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <path
        d={PAPERCLIP_PATH}
        fill="none"
        strokeWidth={2.8}
        strokeLinecap="round"
        className={INK_STROKE}
      />
    </svg>
  )
}

function polar(cx: number, cy: number, radius: number, degrees: number) {
  const radians = ((degrees - 90) * Math.PI) / 180
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) }
}

function donutSlice(start: number, end: number) {
  const outerStart = polar(28, 28, 22, start)
  const outerEnd = polar(28, 28, 22, end)
  const innerEnd = polar(28, 28, 10, end)
  const innerStart = polar(28, 28, 10, start)
  const large = end - start > 180 ? 1 : 0
  return `M ${outerStart.x} ${outerStart.y} A 22 22 0 ${large} 1 ${outerEnd.x} ${outerEnd.y} L ${innerEnd.x} ${innerEnd.y} A 10 10 0 ${large} 0 ${innerStart.x} ${innerStart.y} Z`
}

const DONUT_SLICES = [
  { d: donutSlice(0, 120), tone: 'fill-hl-1' },
  { d: donutSlice(120, 225), tone: 'fill-hl-2' },
  { d: donutSlice(225, 360), tone: 'fill-hl-3' },
] as const

function DonutArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 56 56"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <g strokeWidth={2.6} strokeLinejoin="round" className={INK_STROKE}>
        {DONUT_SLICES.map((slice) => (
          <path key={slice.tone} d={slice.d} className={slice.tone} />
        ))}
      </g>
    </svg>
  )
}

function BezierArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 140 22"
      className={cn('pointer-events-none block h-auto', className)}
    >
      <path
        d="M 8 16 C 28 4 48 20 70 11 C 90 3 112 6 130 14"
        fill="none"
        strokeWidth={2.4}
        strokeLinecap="round"
        className="stroke-foreground/70"
      />
      <path
        d="M 8 16 L 28 4 M 112 6 L 130 14"
        fill="none"
        strokeWidth={1.6}
        strokeLinecap="round"
        className="stroke-foreground/40"
      />
      <circle cx="28" cy="4" r="2.6" className="fill-paper stroke-foreground/80" strokeWidth={1.8} />
      <circle cx="112" cy="6" r="2.6" className="fill-paper stroke-foreground/80" strokeWidth={1.8} />
      <rect
        x="5"
        y="13"
        width="6"
        height="6"
        rx="1"
        className="fill-paper stroke-foreground/80"
        strokeWidth={1.8}
      />
      <rect
        x="127"
        y="11"
        width="6"
        height="6"
        rx="1"
        className="fill-paper stroke-foreground/80"
        strokeWidth={1.8}
      />
    </svg>
  )
}

// ---------------------------------------------------------------- game scene

function GameShelfScene({ reduced, character }: SceneProps) {
  return (
    <SceneStage kind="game">
      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out }}
        className="absolute bottom-4 left-0 h-[6.25rem] w-[9rem] -rotate-3 rounded-xl border-2 border-foreground/80 bg-paper p-1.5 shadow-ink"
      >
        <div className="relative h-full w-full overflow-hidden rounded-lg border-2 border-foreground/80 bg-primary">
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 112 68"
            shapeRendering="crispEdges"
            className="absolute inset-0 size-full"
          >
            <g className="fill-paper/90 stroke-foreground/50" strokeWidth={1}>
              <rect x="12" y="10" width="16" height="4" />
              <rect x="8" y="14" width="24" height="4" />
              <rect x="12" y="18" width="16" height="3" />
            </g>
            <g className="fill-hl-3">
              <path d="M 0 46 L 18 32 L 36 46 Z" />
              <path d="M 54 46 L 78 28 L 102 46 Z" />
              <path d="M 0 44 H 112 V 68 H 0 Z" />
            </g>
            <g className="fill-foreground/80">
              <rect x="0" y="43" width="112" height="3" />
              <rect x="12" y="54" width="12" height="3" />
              <rect x="46" y="58" width="20" height="3" />
              <rect x="84" y="52" width="14" height="3" />
            </g>
            <g className="fill-hl-1">
              <rect x="64" y="12" width="10" height="10" />
            </g>
            <rect x="67" y="14" width="3" height="3" className="fill-paper" />
            <g className="fill-hl-2">
              <rect x="86" y="16" width="3" height="3" />
              <rect x="92" y="16" width="3" height="3" />
              <rect x="83" y="19" width="15" height="3" />
              <rect x="86" y="22" width="9" height="3" />
              <rect x="89" y="25" width="3" height="3" />
            </g>
            <rect x="26" y="26" width="2" height="18" className="fill-paper" />
            <path d="M 28 28 H 40 L 36 33 L 40 38 H 28 Z" className="fill-hl-2" />
          </svg>
          <span className="absolute top-1.5 left-1.5 inline-flex items-center rounded-full border-2 border-foreground/80 bg-paper px-1.5 py-0.5 font-hand text-xs leading-none font-bold text-foreground">
            P1
          </span>
        </div>
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.04 }}
        className="absolute right-0 bottom-2.5 z-10 w-[10.5rem]"
      >
        <div className="relative">
          <div className="absolute -top-[4.25rem] right-[2.25rem]">
            <SceneActor character={character} mood="celebrating" className="size-[5.5rem]" />
          </div>
          <GamepadArt className="relative z-10 w-full" />
          {character ? null : (
            <>
              <Paw className="absolute top-[0.1rem] left-[0.85rem] z-20 w-7 -rotate-12" />
              <Paw flip className="absolute top-[0.1rem] right-[0.85rem] z-20 w-7 rotate-12" />
            </>
          )}
        </div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.6, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.14 }}
        className="absolute top-3 left-[6.75rem] z-20"
      >
        <PixelHeart className="w-5" />
      </motion.div>
      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.6, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.18 }}
        className="absolute top-10 left-3 z-20"
      >
        <PixelSpark className="w-4" />
      </motion.div>
    </SceneStage>
  )
}

// ---------------------------------------------------------------- cheatsheet scene

function CheatSheetShelfScene({ reduced, character }: SceneProps) {
  const kicker = copy.studio.viewer.kickers.cheatsheet
  return (
    <SceneStage kind="cheatsheet">
      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out }}
        className="absolute bottom-4 left-2 h-[8.5rem] w-[10.5rem] -rotate-3 rounded-lg border-2 border-foreground/80 bg-card shadow-ink"
      />
      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.03 }}
        className="absolute bottom-3.5 left-1.5 h-[8.5rem] w-[10.5rem] -rotate-1 overflow-hidden rounded-lg border-2 border-foreground/80 bg-paper shadow-ink"
      >
        <span className="absolute inset-y-0 left-5 w-0.5 bg-margin/70" />
        <span className="absolute top-0 left-1/2 z-10 h-3.5 w-14 -translate-x-1/2 -rotate-1 rounded-b-[4px] border-x border-b border-foreground/40 bg-hl-2/80" />
        <PaperclipArt className="absolute top-2 left-2.5 w-5 -rotate-12" />
        <div className="relative flex h-full flex-col px-2 pt-2.5 pl-7">
          <div className="flex h-[1.3rem] items-center border-b border-rule/70">
            <span className="relative inline-flex max-w-full items-center">
              <motion.span
                aria-hidden="true"
                initial={reduced ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: duration.slow, ease: ease.out }}
                style={{ transformOrigin: 'left center' }}
                className="absolute inset-x-0 h-[0.85rem] -rotate-1 rounded-sm bg-hl-3"
              />
              <span className="relative px-1 font-hand text-[0.74rem] leading-none font-bold text-hl-ink">
                {kicker}
              </span>
            </span>
          </div>
          <div className="flex h-[1.3rem] items-center border-b border-rule/70">
            <span className="relative inline-flex items-center">
              <motion.span
                aria-hidden="true"
                initial={reduced ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: duration.slow,
                  ease: ease.out,
                  delay: reduced ? 0 : 0.12,
                }}
                style={{ transformOrigin: 'left center' }}
                className="absolute inset-x-0 h-[0.85rem] -rotate-1 rounded-sm bg-hl-1"
              />
              <span className="relative px-1 font-hand text-[0.74rem] leading-none font-bold text-hl-ink">
                F = ma
              </span>
            </span>
          </div>
          <div className="flex h-[1.3rem] items-center gap-1.5 border-b border-rule/70">
            <span className="h-1.5 w-[68%] rounded-full bg-foreground/25" />
            <span className="h-1.5 w-[14%] rounded-full bg-foreground/25" />
          </div>
          <div className="flex h-[1.3rem] items-center border-b border-rule/70">
            <span className="relative inline-flex items-center">
              <motion.span
                aria-hidden="true"
                initial={reduced ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: duration.slow,
                  ease: ease.out,
                  delay: reduced ? 0 : 0.2,
                }}
                style={{ transformOrigin: 'left center' }}
                className="absolute inset-x-0 h-[0.85rem] -rotate-1 rounded-sm bg-hl-2"
              />
              <span className="relative px-1 font-hand text-[0.74rem] leading-none font-bold text-hl-ink">
                v = u + at
              </span>
            </span>
          </div>
          <div className="flex h-[1.3rem] items-center gap-1.5 border-b border-rule/70">
            <span className="h-1.5 w-[42%] rounded-full bg-foreground/25" />
            <span className="h-1.5 w-[26%] rounded-full bg-foreground/25" />
          </div>
        </div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.12 }}
        className="absolute bottom-2.5 left-0 z-20 w-[4.75rem]"
      >
        <div className="relative -rotate-6 rounded-[6px] border-2 border-foreground/80 bg-sticky p-1.5 shadow-ink">
          <span className="absolute -top-1.5 left-1/2 h-3 w-8 -translate-x-1/2 rotate-2 rounded-[2px] bg-hl-1/80" />
          <p className="font-hand text-[0.68rem] leading-tight font-bold text-foreground">
            Yaad rakh!
          </p>
          <span className="mt-1 block h-1 w-4/5 rounded-full bg-foreground/25" />
          <span className="mt-1 block h-1 w-3/5 rounded-full bg-foreground/25" />
        </div>
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.06 }}
        className="absolute right-1.5 bottom-[3.25rem] z-10"
      >
        <SceneActor character={character} mood="thinking" className="size-[5.5rem]" />
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.08 }}
        className="absolute right-0 bottom-[3.1rem] z-20"
      >
        <div className="relative w-[7.25rem] -rotate-[32deg]">
          <HighlighterArt className="w-full" />
          {character ? null : (
            <Paw className="absolute top-[0.15rem] left-[2.3rem] w-7 rotate-12" />
          )}
        </div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.6, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.18 }}
        className="absolute top-4 left-[11.25rem] z-20"
      >
        <PixelSpark className="w-4" />
      </motion.div>
    </SceneStage>
  )
}

// ---------------------------------------------------------------- visuals scene

function VisualShelfScene({ reduced, character }: SceneProps) {
  const bars = [
    { height: 'h-6', tone: 'bg-hl-1' },
    { height: 'h-11', tone: 'bg-hl-2' },
    { height: 'h-8', tone: 'bg-hl-3' },
  ] as const
  const swatches = [
    { tone: 'bg-hl-1', rotate: -10 },
    { tone: 'bg-hl-2', rotate: 0 },
    { tone: 'bg-hl-3', rotate: 10 },
  ] as const
  return (
    <SceneStage kind="visual">
      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out }}
        className="absolute bottom-4 left-1 h-[8.75rem] w-[10.75rem] rotate-1 rounded-xl border-2 border-foreground/80 bg-paper p-2.5 shadow-ink"
      >
        <div className="flex items-center gap-1.5">
          <span className="relative inline-flex items-center">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 h-3 -rotate-1 rounded-sm bg-hl-1"
            />
            <span className="relative px-1 font-hand text-[0.68rem] leading-none font-bold text-hl-ink">
              {copy.studio.viewer.kickers.visual}
            </span>
          </span>
          <PixelSpark className="ml-auto w-4" />
        </div>
        <div className="relative mt-2 flex h-[4.15rem] items-end gap-2 rounded-md border border-dashed border-foreground/50 px-2.5 pt-2 pb-2">
          <div className="flex h-full items-end gap-1.5">
            {bars.map((bar, index) => (
              <motion.span
                key={bar.tone}
                initial={reduced ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{
                  duration: duration.slow,
                  ease: ease.out,
                  delay: reduced ? 0 : 0.12 + index * 0.04,
                }}
                style={{ transformOrigin: 'bottom center' }}
                className={cn(
                  'block w-4 rounded-t-[4px] border-2 border-foreground/80',
                  bar.height,
                  bar.tone,
                )}
              />
            ))}
          </div>
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 0.6, rotate: -24 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ duration: duration.slow, ease: ease.out, delay: reduced ? 0 : 0.14 }}
            className="ml-auto size-13 shrink-0"
          >
            <DonutArt className="size-full" />
          </motion.div>
          <span className="absolute -top-1 -left-1 size-2 rounded-[2px] border-2 border-foreground/80 bg-paper" />
          <span className="absolute -top-1 -right-1 size-2 rounded-[2px] border-2 border-foreground/80 bg-paper" />
          <span className="absolute -bottom-1 -left-1 size-2 rounded-[2px] border-2 border-foreground/80 bg-paper" />
          <span className="absolute -bottom-1 -right-1 size-2 rounded-[2px] border-2 border-foreground/80 bg-paper" />
        </div>
        <BezierArt className="mt-1.5 w-full" />
      </motion.div>

      <div aria-hidden="true" className="absolute bottom-1 left-0 z-20 flex">
        {swatches.map((swatch, index) => (
          <motion.span
            key={swatch.tone}
            initial={reduced ? false : { opacity: 0, y: 6, rotate: swatch.rotate }}
            animate={{ opacity: 1, y: 0, rotate: swatch.rotate }}
            transition={{
              duration: duration.base,
              ease: ease.out,
              delay: reduced ? 0 : 0.08 + index * 0.03,
            }}
            className={cn(
              'block size-5 rounded-[5px] border-2 border-foreground/80 shadow-ink',
              index > 0 && '-ml-1',
              swatch.tone,
            )}
          />
        ))}
      </div>

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.06 }}
        className="absolute right-0 bottom-[4.25rem] z-10"
      >
        <div className="relative size-[5.5rem]">
          <SceneActor character={character} mood="creating" className="size-[5.5rem]" />
          {character ? null : (
            <BeretArt className="absolute -top-[0.8rem] left-1/2 z-10 w-[4.3rem] -translate-x-1/2 -rotate-6" />
          )}
        </div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : 0.08 }}
        className="absolute right-0 bottom-[3.25rem] z-20"
      >
        <div className="relative w-[7rem] -rotate-[28deg]">
          <BrushArt className="w-full" />
          {character ? null : (
            <Paw className="absolute top-[0.2rem] left-[2.5rem] w-7 rotate-12" />
          )}
        </div>
      </motion.div>

      <motion.span
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.16 }}
        className="absolute top-[5.7rem] left-[11.15rem] z-20 block size-2.5 rounded-full border-2 border-foreground/80 bg-hl-2"
      />
      <motion.span
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.2 }}
        className="absolute top-[4.5rem] left-[10.95rem] z-20 block size-2 rounded-full border-2 border-foreground/80 bg-hl-3"
      />
      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.6, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.18 }}
        className="absolute top-0 left-[9.5rem] z-20"
      >
        <PixelSpark className="w-4" />
      </motion.div>
    </SceneStage>
  )
}

// ---------------------------------------------------------------- flashcards scene

const DECK_LAYERS = [
  { transform: 'translate(9px, 9px) rotate(4deg)', toneOffset: 2, front: false },
  { transform: 'translate(-8px, 5px) rotate(-3deg)', toneOffset: 1, front: false },
  { transform: 'translate(0px, 0px) rotate(1deg)', toneOffset: 0, front: true },
] as const

function FlashcardShelfScene({ reduced, character }: SceneProps) {
  const t = copy.studio.flashcards
  return (
    <SceneStage kind="flashcard">
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.base, ease: ease.out }}
        className="absolute top-[-0.25rem] left-1/2 z-0 -translate-x-1/2"
      >
        <SceneActor character={character} mood="peek" className="size-24" />
      </motion.div>

      <div aria-hidden="true" className="absolute bottom-3 left-1/2 h-28 w-36 -translate-x-1/2">
        {DECK_LAYERS.map((layer, index) => {
          const tone = flashcardToneAt(layer.toneOffset)
          return (
            <motion.div
              key={layer.toneOffset}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: duration.base,
                ease: ease.out,
                delay: reduced ? 0 : 0.04 + index * 0.03,
              }}
              className="absolute inset-0"
            >
              <div
                className={cn(
                  'flex h-full flex-col justify-between rounded-xl border-2 border-foreground/80 px-2.5 py-1.5 shadow-ink',
                  tone.face,
                  tone.ink,
                )}
                style={{ transform: layer.transform }}
              >
                {layer.front ? (
                  <>
                    <span className="inline-flex w-fit items-center rounded-full border-2 border-foreground/80 bg-paper px-1.5 py-0.5 font-hand text-xs leading-none font-bold text-foreground">
                      {t.questionLabel}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1.5">
                      <span className="block h-1.5 w-4/5 rounded-full bg-current opacity-30" />
                      <span className="block h-1.5 w-3/5 rounded-full bg-current opacity-30" />
                    </span>
                  </>
                ) : (
                  <span className="mt-auto inline-flex w-fit items-center rounded-full border-2 border-foreground/80 bg-paper px-1.5 py-0.5 font-hand text-[0.68rem] leading-none font-bold text-foreground">
                    {t.answerLabel}
                  </span>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>

      {character ? null : (
        <>
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...spring.snappy, delay: reduced ? 0 : 0.14 }}
            className="absolute top-[2.75rem] left-[3.85rem] z-20"
          >
            <Paw className="w-6 -rotate-12" />
          </motion.div>
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...spring.snappy, delay: reduced ? 0 : 0.16 }}
            className="absolute top-[2.75rem] right-[3.85rem] z-20"
          >
            <Paw flip className="w-6 rotate-12" />
          </motion.div>
        </>
      )}

      <motion.div
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0, scale: 0.6, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ ...spring.snappy, delay: reduced ? 0 : 0.18 }}
        className="absolute top-5 left-[11.25rem] z-20"
      >
        <PixelSpark className="w-4" />
      </motion.div>
    </SceneStage>
  )
}

// ---------------------------------------------------------------- export

export function StudioShelfScene({
  kind,
  reduced,
  character,
}: {
  kind: StudioKind
  reduced: boolean
  character: PersonaConfig | null
}) {
  if (kind === 'game') return <GameShelfScene reduced={reduced} character={character} />
  if (kind === 'cheatsheet') return <CheatSheetShelfScene reduced={reduced} character={character} />
  if (kind === 'visual') return <VisualShelfScene reduced={reduced} character={character} />
  return <FlashcardShelfScene reduced={reduced} character={character} />
}
