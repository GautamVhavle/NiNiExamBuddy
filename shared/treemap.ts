// shared/treemap.ts, deterministic squarified treemap layout for the Dimaag map.
// Pure geometry: values are laid out as proportional rectangles that fill the
// supplied bounds, with aspect ratios kept as square as a greedy row split allows.
export type TreemapInputItem = { id: string; value: number }

export type TreemapRect = {
  id: string
  x: number
  y: number
  width: number
  height: number
}

function sum(values: readonly number[]): number {
  let total = 0
  for (const value of values) total += value
  return total
}

/** Worst (largest) aspect ratio of laying one row along a side of length `side`. */
function worstAspect(row: readonly number[], side: number): number {
  if (row.length === 0 || side <= 0) return Number.POSITIVE_INFINITY
  const rowSum = sum(row)
  if (rowSum <= 0) return Number.POSITIVE_INFINITY
  let max = row[0]
  let min = row[0]
  for (const area of row) {
    if (area > max) max = area
    if (area < min) min = area
  }
  const side2 = side * side
  const sum2 = rowSum * rowSum
  return Math.max((side2 * max) / sum2, sum2 / (side2 * min))
}

export function squarify(
  items: readonly TreemapInputItem[],
  width: number,
  height: number,
): TreemapRect[] {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return []
  }
  const clean = items
    .filter((item) => Number.isFinite(item.value) && item.value > 0)
    .map((item) => ({ id: item.id, value: item.value }))
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
  if (clean.length === 0) return []

  const total = sum(clean.map((item) => item.value))
  const scale = (width * height) / total
  const areas = clean.map((item) => ({ id: item.id, area: item.value * scale }))
  const rects: TreemapRect[] = []

  let x = 0
  let y = 0
  let remainingWidth = width
  let remainingHeight = height
  let row: { id: string; area: number }[] = []
  let index = 0

  const layoutRow = (final: boolean) => {
    if (row.length === 0) return
    const rowSum = sum(row.map((item) => item.area))
    if (remainingWidth >= remainingHeight) {
      // Lay a vertical strip along the left edge; row items stack top to bottom.
      // The final row consumes the whole remaining region so tiny float drift
      // from earlier strips never leaves a sliver of empty canvas.
      const stripWidth = final
        ? remainingWidth
        : Math.min(remainingWidth, rowSum / Math.max(remainingHeight, Number.EPSILON))
      let itemY = y
      for (let itemIndex = 0; itemIndex < row.length; itemIndex += 1) {
        const item = row[itemIndex]
        const isLast = itemIndex === row.length - 1
        const itemHeight = isLast ? y + remainingHeight - itemY : item.area / stripWidth
        rects.push({
          id: item.id,
          x,
          y: itemY,
          width: stripWidth,
          height: Math.max(0, itemHeight),
        })
        itemY += itemHeight
      }
      x += stripWidth
      remainingWidth = Math.max(0, remainingWidth - stripWidth)
    } else {
      // Lay a horizontal strip along the top edge; row items stack left to right.
      const stripHeight = final
        ? remainingHeight
        : Math.min(remainingHeight, rowSum / Math.max(remainingWidth, Number.EPSILON))
      let itemX = x
      for (let itemIndex = 0; itemIndex < row.length; itemIndex += 1) {
        const item = row[itemIndex]
        const isLast = itemIndex === row.length - 1
        const itemWidth = isLast ? x + remainingWidth - itemX : item.area / stripHeight
        rects.push({
          id: item.id,
          x: itemX,
          y,
          width: Math.max(0, itemWidth),
          height: stripHeight,
        })
        itemX += itemWidth
      }
      y += stripHeight
      remainingHeight = Math.max(0, remainingHeight - stripHeight)
    }
    row = []
  }

  while (index < areas.length) {
    const next = areas[index]
    const side = Math.min(remainingWidth, remainingHeight)
    const candidate = [...row, next]
    if (row.length === 0 || worstAspect(candidate.map((item) => item.area), side) <= worstAspect(row.map((item) => item.area), side)) {
      row = candidate
      index += 1
    } else {
      layoutRow(false)
    }
  }
  layoutRow(true)
  return rects
}
