import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { maximalRectangles } from './maximal-rectangles'

const TOLERANCE_MM = 10
const CORNER_MATCH_MM = 1e-6
const BOX_WIDTH_MM = 12000
const BOX_DEPTH_MM = 6000

function byCorner(a: Point, b: Point): number {
  return a.x - b.x || a.y - b.y
}

function plainSortedCorners(rectangle: readonly Point[]): Point[] {
  return rectangle.map(({ x, y }) => ({ x: x + 0, y: y + 0 })).sort(byCorner)
}

function rotated(points: readonly Point[], radians: number): Point[] {
  return points.map(({ x, y }) => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  }))
}

const BOX: Point[] = [
  { x: 0, y: 0 },
  { x: BOX_WIDTH_MM, y: 0 },
  { x: BOX_WIDTH_MM, y: BOX_DEPTH_MM },
  { x: 0, y: BOX_DEPTH_MM },
]

describe('maximalRectangles frame rotation', () => {
  it.each([Math.PI / 2, -Math.PI / 2, Math.PI, -Math.PI, 0])(
    'returns exact integer corners when the longest side is a quarter turn (%s rad) from the axes',
    (turn) => {
      const upright = rotated(BOX, turn).map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))

      const rectangles = maximalRectangles([upright], TOLERANCE_MM)

      expect(rectangles).toHaveLength(1)
      expect(plainSortedCorners(rectangles[0] ?? [])).toEqual(plainSortedCorners(upright))
    },
  )

  it('returns exact integer corners for a frame within 1e-12 rad of the axes', () => {
    const nearlyAxisAligned: Point[] = [
      { x: 0, y: 0 },
      { x: 1e12, y: 1 },
      { x: 1e12, y: BOX_DEPTH_MM },
      { x: 0, y: BOX_DEPTH_MM },
    ]

    const rectangles = maximalRectangles([nearlyAxisAligned], TOLERANCE_MM)

    expect(rectangles.length).toBeGreaterThan(0)
    for (const corner of rectangles.flat()) {
      expect(Number.isInteger(corner.x + 0)).toBe(true)
      expect(Number.isInteger(corner.y + 0)).toBe(true)
    }
  })

  it.each([1e-5, 1e-4])(
    'keeps a real turn of %s rad instead of snapping it to the axes',
    (turn) => {
      const tilted = rotated(BOX, turn)

      const rectangles = maximalRectangles([tilted], TOLERANCE_MM)

      expect(rectangles).toHaveLength(1)
      const found = rectangles[0] ?? []
      for (const corner of tilted) {
        const nearest = Math.min(...found.map((c) => Math.hypot(c.x - corner.x, c.y - corner.y)))
        expect(nearest).toBeLessThan(CORNER_MATCH_MM)
      }
    },
  )
})
