import { cn } from 'cn'
import type { StudyStage } from '@shared/types'
import { STAGE_ART, STAGE_ART_GRID } from '@/lib/stage-art/sprites'

type ColorRun = { fill: string; d: string }

/** Merges each colour's cells into horizontal runs so one sprite is a handful of paths. */
function buildRuns(stage: StudyStage): readonly ColorRun[] {
  const { mask, palette } = STAGE_ART[stage]
  const byColor = new Map<string, string[]>()
  mask.forEach((row, y) => {
    let x = 0
    while (x < STAGE_ART_GRID) {
      const key = row[x] ?? '.'
      if (key === '.') {
        x += 1
        continue
      }
      let width = 1
      while (row[x + width] === key) width += 1
      const fill = palette[key]
      if (fill) {
        const runs = byColor.get(fill) ?? []
        runs.push(`M${x} ${y}h${width}v1h-${width}z`)
        byColor.set(fill, runs)
      }
      x += width
    }
  })
  return [...byColor.entries()].map(([fill, runs]) => ({ fill, d: runs.join('') }))
}

const STAGE_ART_RUNS = new Map<StudyStage, readonly ColorRun[]>(
  (Object.keys(STAGE_ART) as StudyStage[]).map((stage) => [stage, buildRuns(stage)]),
)

export type StageArtProps = {
  /** Which study stage's object to draw. */
  stage: StudyStage
  /** CSS size in px. 32 keeps every pixel of the 16×16 grid an exact 2 px square. */
  size?: number
  className?: string
}

/**
 * Pixel-art object for one onboarding stage option (school bag, microscope,
 * rocket, graduation cap…) in the same flat outline style as the pixel
 * buddies. Decorative: the option's label beside it carries the meaning.
 */
export function StageArt({ stage, size = 32, className }: StageArtProps) {
  const runs = STAGE_ART_RUNS.get(stage) ?? []
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="stage-art"
      data-stage={stage}
      viewBox={`0 0 ${STAGE_ART_GRID} ${STAGE_ART_GRID}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn('pointer-events-none shrink-0 select-none', className)}
    >
      {runs.map((run) => (
        <path key={run.fill} d={run.d} fill={run.fill} />
      ))}
    </svg>
  )
}
