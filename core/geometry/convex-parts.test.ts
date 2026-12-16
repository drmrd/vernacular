import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { convexParts } from './convex-parts'
import { convexHull } from './convex-hull'
import { pointInPolygon, polygonArea } from './polygon'

const AREA_TOLERANCE_MM2 = 1
const NEAR_SIDE_OFFSET_MM = 0.0005
const REFLEX_OFFSET_MM = 0.002
const ROOM_SIDE_MM = 10_000
const ARM_MM = 4000
const SQUARE_CORNERS = 4

function pts(...coordinates: [number, number][]): Point[] {
  return coordinates.map(([x, y]) => ({ x, y }))
}

function square(): Point[] {
  return pts([0, 0], [ROOM_SIDE_MM, 0], [ROOM_SIDE_MM, ROOM_SIDE_MM], [0, ROOM_SIDE_MM])
}

function isConvexCounterclockwise(part: readonly Point[]): boolean {
  return part.every((corner, index) => {
    const before = part[(index + part.length - 1) % part.length] as Point
    const after = part[(index + 1) % part.length] as Point
    const turn =
      (corner.x - before.x) * (after.y - corner.y) - (corner.y - before.y) * (after.x - corner.x)
    return turn >= 0
  })
}

function totalArea(parts: readonly Point[][]): number {
  return parts.reduce((sum, part) => sum + polygonArea(part), 0)
}

function coversPoint(parts: readonly Point[][], point: Point): boolean {
  return parts.some((part) => pointInPolygon(point, convexHull(part)))
}

describe('convexParts', () => {
  it('returns a convex room as one counterclockwise part, also from a clockwise outline', () => {
    const clockwise = [...square()].reverse()

    for (const outline of [square(), clockwise]) {
      const parts = convexParts(outline)

      expect(parts).toHaveLength(1)
      expect(polygonArea(parts[0] as Point[])).toBeCloseTo(ROOM_SIDE_MM * ROOM_SIDE_MM, 0)
    }
  })

  it.each([
    [
      'an L room',
      pts(
        [0, 0],
        [ROOM_SIDE_MM, 0],
        [ROOM_SIDE_MM, ARM_MM],
        [ARM_MM, ARM_MM],
        [ARM_MM, ROOM_SIDE_MM],
        [0, ROOM_SIDE_MM],
      ),
    ],
    [
      'a C room',
      pts(
        [0, 0],
        [ROOM_SIDE_MM, 0],
        [ROOM_SIDE_MM, ARM_MM],
        [ARM_MM, ARM_MM],
        [ARM_MM, ROOM_SIDE_MM - ARM_MM],
        [ROOM_SIDE_MM, ROOM_SIDE_MM - ARM_MM],
        [ROOM_SIDE_MM, ROOM_SIDE_MM],
        [0, ROOM_SIDE_MM],
      ),
    ],
  ])('splits %s into convex counterclockwise parts that add up to its area', (_name, room) => {
    const parts = convexParts(room)

    expect(parts.every(isConvexCounterclockwise)).toBe(true)
    expect(Math.abs(totalArea(parts) - polygonArea(room))).toBeLessThan(AREA_TOLERANCE_MM2)
  })

  it.each([
    ['exactly on', 0],
    ['0.0005 mm off', NEAR_SIDE_OFFSET_MM],
  ])('drops a corner that lies %s a side', (_name, offset) => {
    const room = pts(
      [0, 0],
      [ROOM_SIDE_MM / 2, offset],
      [ROOM_SIDE_MM, 0],
      [ROOM_SIDE_MM, ARM_MM],
      [0, ARM_MM],
    )

    const parts = convexParts(room)

    expect(parts).toHaveLength(1)
    expect(parts[0]).toHaveLength(SQUARE_CORNERS)
  })

  it('keeps the area when a reflex corner lies 0.002 mm off a side', () => {
    const room = pts(
      [0, 0],
      [ROOM_SIDE_MM / 2, REFLEX_OFFSET_MM],
      [ROOM_SIDE_MM, 0],
      [ROOM_SIDE_MM, ARM_MM],
      [0, ARM_MM],
    )

    const parts = convexParts(room)

    expect(Math.abs(totalArea(parts) - polygonArea(room))).toBeLessThan(AREA_TOLERANCE_MM2)
  })

  it('gives no part for fewer than three corners', () => {
    expect(convexParts(pts([0, 0], [ROOM_SIDE_MM, 0]))).toEqual([])
    expect(convexParts([])).toEqual([])
  })

  it('leaves the outline it is given unchanged', () => {
    const outline = [...square()].reverse()
    const before = structuredClone(outline)

    convexParts(outline)

    expect(outline).toEqual(before)
  })

  it.each([
    [
      'a keyhole room around a court',
      pts(
        [5000, 0],
        [10_000, 0],
        [10_000, 10_000],
        [0, 10_000],
        [0, 0],
        [5000, 0],
        [5000, 4000],
        [4000, 4000],
        [4000, 6000],
        [6000, 6000],
        [6000, 4000],
        [5000, 4000],
      ),
      { x: 5000, y: 5000 },
    ],
    [
      'a pinched ring',
      pts(
        [0, 0],
        [4000, 0],
        [4000, 4000],
        [8000, 4000],
        [8000, 8000],
        [4000, 8000],
        [4000, 4000],
        [0, 4000],
      ),
      { x: 2000, y: 6000 },
    ],
  ])('covers no point outside %s', (_name, ring, outside) => {
    const parts = convexParts(ring)

    expect(coversPoint(parts, outside)).toBe(false)
    expect(parts.every(isConvexCounterclockwise)).toBe(true)
  })
})

describe('convexParts on a triangle and on a ring without an ear', () => {
  it('gives exactly the triangle, counterclockwise, for a triangle room', () => {
    const triangle = pts([0, 0], [ROOM_SIDE_MM, 0], [0, ROOM_SIDE_MM])

    expect(convexParts(triangle)).toEqual([triangle])
    expect(convexParts([...triangle].reverse())).toEqual([triangle])
  })

  it('drops the rest of a bow tie ring, as no ear exists, so the parts cover less', () => {
    const bowTie = pts([0, 0], [4000, 0], [2000, 2000], [4000, 4000], [0, 4000], [2000, 2000])

    const parts = convexParts(bowTie)

    expect(parts).toEqual([])
    expect(totalArea(parts)).toBeLessThan(Math.abs(polygonArea(bowTie)))
  })
})
