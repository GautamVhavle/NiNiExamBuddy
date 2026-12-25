import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { squarify } from '../treemap.ts'

type Rect = { x: number; y: number; width: number; height: number }

function areaSum(rects: Rect[]): number {
  return rects.reduce((sum, rect) => sum + rect.width * rect.height, 0)
}

function overlaps(a: Rect, b: Rect): boolean {
  const epsilon = 1e-6
  return (
    a.x < b.x + b.width - epsilon &&
    a.x + a.width > b.x + epsilon &&
    a.y < b.y + b.height - epsilon &&
    a.y + a.height > b.y + epsilon
  )
}

describe('squarify', () => {
  it('returns no rectangles for empty or non-positive input', () => {
    assert.deepEqual(squarify([], 100, 100), [])
    assert.deepEqual(
      squarify(
        [
          { id: 'a', value: 0 },
          { id: 'b', value: -4 },
          { id: 'c', value: Number.NaN },
        ],
        100,
        100,
      ),
      [],
    )
    assert.deepEqual(squarify([{ id: 'a', value: 1 }], 0, 100), [])
  })

  it('fills the full bounds for a single item', () => {
    const rects = squarify([{ id: 'only', value: 42 }], 320, 180)
    assert.equal(rects.length, 1)
    assert.deepEqual(rects[0], { id: 'only', x: 0, y: 0, width: 320, height: 180 })
  })

  it('proportional areas, no overlaps, inside bounds and deterministic', () => {
    const items = [
      { id: 'history', value: 500 },
      { id: 'study', value: 300 },
      { id: 'soul', value: 120 },
      { id: 'turn', value: 60 },
      { id: 'rules', value: 40 },
      { id: 'tiny', value: 2 },
    ]
    const width = 640
    const height = 360
    const first = squarify(items, width, height)
    const second = squarify(items, width, height)
    assert.deepEqual(first, second)
    assert.equal(first.length, items.length)
    assert.ok(Math.abs(areaSum(first) - width * height) < 0.01)

    const total = items.reduce((sum, item) => sum + item.value, 0)
    for (const item of items) {
      const rect = first.find((entry) => entry.id === item.id)
      assert.ok(rect, item.id)
      assert.ok(rect.x >= -1e-6 && rect.y >= -1e-6, item.id)
      assert.ok(rect.x + rect.width <= width + 1e-4, item.id)
      assert.ok(rect.y + rect.height <= height + 1e-4, item.id)
      const expectedArea = (item.value / total) * width * height
      assert.ok(Math.abs(rect.width * rect.height - expectedArea) < 0.05, `${item.id} area`)
    }
    for (let i = 0; i < first.length; i += 1) {
      for (let j = i + 1; j < first.length; j += 1) {
        assert.equal(overlaps(first[i], first[j]), false, `${first[i].id} vs ${first[j].id}`)
      }
    }
  })
})
