import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { interiorPoint } from './interior-point'
import { pointInPolygon } from './polygon'

const MIN_ANCHOR_CLEARANCE_MM = 1

function ringOf(...corners: readonly (readonly [number, number])[]): Point[] {
  return corners.map(([x, y]) => ({ x, y }))
}

function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const along = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)
  const t = Math.min(1, Math.max(0, along))
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy))
}

function distanceToRing(point: Point, ring: readonly Point[]): number {
  return Math.min(
    ...ring.map((start, index) =>
      distanceToSegment(point, start, ring[(index + 1) % ring.length]!),
    ),
  )
}

/** The point the search found, checked to lie inside the outline, outside the holes, and off every edge. */
function expectStrictlyInside(
  outline: readonly Point[],
  holes: readonly (readonly Point[])[],
  found: Point | undefined,
): Point {
  expect(found).toBeDefined()
  const point = found as Point
  expect(pointInPolygon(point, outline)).toBe(true)
  for (const hole of holes) expect(pointInPolygon(point, hole)).toBe(false)
  const clearance = Math.min(...[outline, ...holes].map((ring) => distanceToRing(point, ring)))
  expect(clearance).toBeGreaterThan(MIN_ANCHOR_CLEARANCE_MM)
  return point
}

describe('interiorPoint', () => {
  it('puts the point of an L-shaped outline off its outline at the reflex corner', () => {
    const outline = ringOf([0, 0], [2000, 0], [2000, 1000], [4000, 1000], [4000, 2000], [0, 2000])

    expectStrictlyInside(outline, [], interiorPoint(outline))
  })

  it('puts the point outside a hole whose edge lies halfway up the outline', () => {
    const hole = ringOf([1500, 1000], [2500, 1000], [2500, 1500], [1500, 1500])
    const outline = ringOf([0, 0], [4000, 0], [4000, 3000], [0, 3000])

    expectStrictlyInside(outline, [hole], interiorPoint(outline, [hole]))
  })

  it('puts the point in the middle of the widest stretch when a hole splits the middle row', () => {
    const hole = ringOf([500, 1000], [1500, 1000], [1500, 2000], [500, 2000])
    const outline = ringOf([0, 0], [4000, 0], [4000, 3000], [0, 3000])

    const point = expectStrictlyInside(outline, [hole], interiorPoint(outline, [hole]))

    expect(point.x).toBeCloseTo(2750)
  })

  it('finds no point in an outline that has no height', () => {
    const collapsed = ringOf([50, 50], [3950, 50], [3950, 50], [50, 50])

    expect(interiorPoint(collapsed)).toBeUndefined()
  })
})
