import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { outsetEdges, outsetPolygon } from './polygon'
import type { PlanEdge } from './ring-edges'
import { crossProduct, dot, subtract } from './vector'

// The bottom turns by under three degrees at (4000, 0), where the offset goes from 100 to 400, so
// that corner is beveled and the outset polygon has one side more than the input has edges.
const COUNTER_CLOCKWISE: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 8000, y: 200 },
  { x: 8000, y: 4000 },
  { x: 0, y: 4000 },
]
const OFFSETS = [100, 400, 100, 100, 100]
const CLOCKWISE = [...COUNTER_CLOCKWISE].reverse()
// The same offset for the same stretch of wall, with the edges listed the other way round.
const CLOCKWISE_OFFSETS = [100, 100, 400, 100, 100]
const PLACES = 0

/** Where the side starts and ends in the ring, as indices; a side of the ring is one step apart. */
function stepAlong(ring: readonly Point[], { from, to }: PlanEdge): number {
  const at = (point: Point) => ring.findIndex(({ x, y }) => x === point.x && y === point.y)
  if (at(from) < 0 || at(to) < 0) return Number.NaN
  return (at(to) - at(from) + ring.length) % ring.length
}

/** How far the point lies to the right of the line from `start` to `end`. */
function rightOf(point: Point, start: Point, end: Point): number {
  const along = subtract(end, start)
  return crossProduct(subtract(point, start), along) / Math.hypot(along.x, along.y)
}

describe.each([
  { winding: 'counterclockwise', polygon: COUNTER_CLOCKWISE, offsets: OFFSETS, outside: 1 },
  { winding: 'clockwise', polygon: CLOCKWISE, offsets: CLOCKWISE_OFFSETS, outside: -1 },
])('outsetEdges of a $winding polygon', ({ polygon, offsets, outside }) => {
  const ring = outsetPolygon(polygon, offsets)
  const edges = outsetEdges(polygon, offsets)

  it('gives one edge per input edge, each a side of the outset polygon', () => {
    expect(ring).toHaveLength(polygon.length + 1)
    expect(edges).toHaveLength(polygon.length)
    expect(edges.map((edge) => stepAlong(ring, edge))).toEqual(polygon.map(() => 1))
  })

  it('keeps them in step with the input, each outward by its own offset and running its way', () => {
    edges.forEach(({ from, to }, index) => {
      const start = polygon[index]!
      const end = polygon[(index + 1) % polygon.length]!

      for (const point of [from, to]) {
        expect(outside * rightOf(point, start, end), `edge ${index}`).toBeCloseTo(
          offsets[index]!,
          PLACES,
        )
      }
      expect(dot(subtract(to, from), subtract(end, start)), `edge ${index}`).toBeGreaterThan(0)
    })
  })
})
