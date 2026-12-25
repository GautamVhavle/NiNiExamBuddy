// src/features/chat/ContextTreemap.tsx, squarified "Dimaag ka naksha" canvas.
// Tiles are proportional to each prompt layer's token estimate. Large tiles
// are direct buttons; tiny tiles stay decorative because the legend below
// always provides 44 px controls for every layer (docs/design-system.md §5).
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import type { ContextLayer, ContextLayerId } from '@shared/types'
import { squarify } from '@shared/treemap'
import { cn } from 'cn'
import { copy } from '@/copy'
import { ease, useMotionPrefs } from '@/lib/motion'
import { formatTokens } from './context-budget'
import { contextLayerTone } from './context-map-ui'

export type ContextTreemapProps = {
  layers: readonly ContextLayer[]
  selectedId: ContextLayerId | null
  onSelect: (id: ContextLayerId) => void
  ariaLabel: string
  className?: string
}

type Size = { width: number; height: number }

const FALLBACK_SIZE: Size = { width: 640, height: 320 }

function useElementSize(ref: React.RefObject<HTMLDivElement | null>): Size {
  const [size, setSize] = useState<Size>(FALLBACK_SIZE)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => {
      const rect = node.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setSize((previous) => {
          const next = { width: Math.round(rect.width), height: Math.round(rect.height) }
          return previous.width === next.width && previous.height === next.height ? previous : next
        })
      }
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])
  return size
}

export function ContextTreemap({
  layers,
  selectedId,
  onSelect,
  ariaLabel,
  className,
}: ContextTreemapProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(frameRef)
  const { reduced } = useMotionPrefs()

  const visibleLayers = useMemo(
    () => layers.filter((layer) => layer.tokens > 0),
    [layers],
  )
  const layerById = useMemo(
    () => new Map(visibleLayers.map((layer) => [layer.id, layer])),
    [visibleLayers],
  )
  const rects = useMemo(
    () =>
      squarify(
        visibleLayers.map((layer) => ({ id: layer.id, value: layer.tokens })),
        size.width,
        size.height,
      ),
    [visibleLayers, size.height, size.width],
  )

  return (
    <div
      ref={frameRef}
      data-slot="context-treemap"
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative h-[14rem] w-full min-w-0 overflow-hidden rounded-lg border-2 border-foreground/80 bg-card p-[2px] sm:h-[17rem]',
        className,
      )}
    >
      {rects.map((rect, index) => {
        const layer = layerById.get(rect.id as ContextLayerId)
        if (!layer) return null
        const tone = contextLayerTone(layer.id)
        const isSelected = selectedId === layer.id
        const width = Math.max(0, rect.width - 2)
        const height = Math.max(0, rect.height - 2)
        const title = copy.chat.context.map.layers[layer.id]
        const short = copy.chat.context.map.layerShorts[layer.id]
        const tokenText = formatTokens(layer.tokens)
        // Keep the tile calm: short label fits only when the tile is wide
        // enough for its actual characters, tokens appear on roomy tiles.
        const showLabel = width >= 34 + short.length * 7 && height >= 38
        const showTokens = width >= 88 && height >= 58
        const interactive = width >= 44 && height >= 44
        const style = {
          left: rect.x + 1,
          top: rect.y + 1,
          width,
          height,
        }
        const motionProps = {
          initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 },
          animate: { opacity: 1, scale: 1 },
          transition: {
            duration: reduced ? 0.15 : 0.24,
            delay: reduced ? 0 : Math.min(index * 0.03, 0.18),
            ease: ease.out,
          },
        }
        const tileContent = showLabel ? (
          <span className="flex min-w-0 flex-col gap-0.5 overflow-hidden px-2 py-1.5">
            <span className="min-w-0 truncate font-hand text-[0.78rem] leading-tight font-bold sm:text-sm">
              {short}
            </span>
            {showTokens ? (
              <span className="font-mono text-[0.65rem] leading-none tracking-tight tabular-nums opacity-85">
                {tokenText}
              </span>
            ) : null}
          </span>
        ) : null

        if (!interactive) {
          return (
            <motion.div
              key={layer.id}
              aria-hidden="true"
              data-slot="context-treemap-tile"
              data-layer={layer.id}
              data-decorative="true"
              className={cn('absolute overflow-hidden rounded-[5px] border', tone.tile)}
              style={style}
              {...motionProps}
            />
          )
        }

        return (
          <motion.button
            key={layer.id}
            type="button"
            data-slot="context-treemap-tile"
            data-layer={layer.id}
            data-selected={isSelected ? 'true' : 'false'}
            aria-pressed={isSelected}
            aria-label={`${title}: ${tokenText} token`}
            title={`${title} · ${tokenText} token`}
            onClick={() => onSelect(layer.id)}
            className={cn(
              'absolute flex cursor-pointer items-start overflow-hidden rounded-[5px] border text-left outline-none transition-[filter,outline-color] hover:brightness-[1.02] focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              tone.tile,
              isSelected && 'z-10 outline-2 outline-offset-[-2px] outline-foreground',
            )}
            style={style}
            {...motionProps}
          >
            {tileContent}
          </motion.button>
        )
      })}
    </div>
  )
}
