import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'
import { convexHull } from './convex-hull'
import { subtractConvexPolygon } from './convex-subtract'
import { polygonArea, polygonPerimeter } from './polygon'
import { isDegenerateFace, LENGTH_TOLERANCE_MM } from './tolerance'

const RUNS = 200
const SEED = 20261214
const AREA_RELATIVE_TOLERANCE = 1e-6
const COORDINATE_STEP_MM = 100
const COORDINATE_STEPS = 100
const MINIMUM_RANDOM_CORNERS = 3
const MAXIMUM_RANDOM_CORNERS = 8

function square(low: Point, high: Point): Point[] {
  return [
    { x: low.x, y: low.y },
    { x: high.x, y: low.y },
    { x: high.x, y: high.y },
    { x: low.x, y: high.y },
  ]
}

const SQUARE = square({ x: 0, y: 0 }, { x: 4000, y: 4000 })

function areaSum(pieces: readonly Point[][]): number {
  return pieces.reduce((sum, piece) => sum + polygonArea(piece), 0)
}

function isConvexCounterclockwise(polygon: readonly Point[]): boolean {
  return polygon.every((corner, index) => {
    const next = polygon[(index + 1) % polygon.length] as Point
    const after = polygon[(index + 2) % polygon.length] as Point
    const turn = (next.x - corner.x) * (after.y - next.y) - (next.y - corner.y) * (after.x - next.x)
    return turn >= 0
  })
}

function isStrictlyInside(point: Point, hole: readonly Point[]): boolean {
  return hole.every((from, index) => {
    const to = hole[(index + 1) % hole.length] as Point
    const side = (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)
    return side > LENGTH_TOLERANCE_MM * Math.hypot(to.x - from.x, to.y - from.y)
  })
}

function clippedToHole(polygon: readonly Point[], hole: readonly Point[]): Point[] {
  return hole.reduce<Point[]>((remainder, from, index) => {
    const to = hole[(index + 1) % hole.length] as Point
    return remainder.length === 0
      ? remainder
      : clipConvexPolygon(remainder, halfPlaneLeftOf(from, to))
  }, polygon.slice())
}

function overlapOf(first: readonly Point[], second: readonly Point[]): Point[] {
  return clippedToHole(first, second)
}

const convexPolygonArbitrary = fc
  .array(
    fc.record({
      x: fc.integer({ min: 0, max: COORDINATE_STEPS }).map((step) => step * COORDINATE_STEP_MM),
      y: fc.integer({ min: 0, max: COORDINATE_STEPS }).map((step) => step * COORDINATE_STEP_MM),
    }),
    { minLength: MINIMUM_RANDOM_CORNERS, maxLength: MAXIMUM_RANDOM_CORNERS },
  )
  .map((points) => convexHull(points))
  .filter(
    (hull) =>
      hull.length >= MINIMUM_RANDOM_CORNERS &&
      !isDegenerateFace(Math.abs(polygonArea(hull)), polygonPerimeter(hull)),
  )

const OVERLAPPING_HOLE = square({ x: 3000, y: 1000 }, { x: 5000, y: 3000 })
const AREA_OUTSIDE_HOLE = 14_000_000

function expectDisjointPiecesCoveringOutsideOfHole(pieces: readonly Point[][]): void {
  expect(areaSum(pieces)).toBeCloseTo(AREA_OUTSIDE_HOLE, 3)
  for (const [index, piece] of pieces.entries()) {
    for (const other of pieces.slice(index + 1)) {
      expect(overlapOf(piece, other)).toEqual([])
    }
  }
}

describe('subtracting a convex polygon from a convex polygon', () => {
  it('leaves four convex counterclockwise pieces around a hole in the middle of a square', () => {
    const hole = square({ x: 1000, y: 1000 }, { x: 3000, y: 3000 })

    const pieces = subtractConvexPolygon(SQUARE, hole)

    expect(pieces).toHaveLength(4)
    expect(pieces.every(isConvexCounterclockwise)).toBe(true)
    expect(areaSum(pieces)).toBeCloseTo(12_000_000, 3)
    expect(pieces.flat().some((point) => isStrictlyInside(point, hole))).toBe(false)
  })

  it('removes the area of a triangular notch cut into one edge of a square', () => {
    const notch: Point[] = [
      { x: 1000, y: 0 },
      { x: 3000, y: 0 },
      { x: 2000, y: 1000 },
    ]

    expect(areaSum(subtractConvexPolygon(SQUARE, notch))).toBeCloseTo(15_000_000, 3)
  })

  it('returns the square itself for a hole that does not overlap it', () => {
    const pieces = subtractConvexPolygon(SQUARE, square({ x: 5000, y: 0 }, { x: 6000, y: 1000 }))

    expect(pieces).toEqual([SQUARE])
  })

  it('returns the square itself for a hole that only touches along one edge', () => {
    const pieces = subtractConvexPolygon(SQUARE, square({ x: 4000, y: 1000 }, { x: 5000, y: 3000 }))

    expect(pieces).toEqual([SQUARE])
  })

  it('returns no pieces for a hole that holds the whole square', () => {
    expect(
      subtractConvexPolygon(SQUARE, square({ x: -1000, y: -1000 }, { x: 5000, y: 5000 })),
    ).toEqual([])
  })

  it('returns the square itself for an empty hole', () => {
    expect(subtractConvexPolygon(SQUARE, [])).toEqual([SQUARE])
  })

  it('keeps 19,400,000 square millimeters of the main south face under a cross gable valley', () => {
    const southFace: Point[] = [
      { x: -400, y: -400 },
      { x: 10400, y: -400 },
      { x: 7000, y: 3000 },
      { x: 3000, y: 3000 },
    ]
    const valleyTriangle: Point[] = [
      { x: 2600, y: -400 },
      { x: 7400, y: -400 },
      { x: 5000, y: 2000 },
    ]

    expect(areaSum(subtractConvexPolygon(southFace, valleyTriangle))).toBeCloseTo(19_400_000, 3)
  })

  describe('with a degenerate or clockwise hole', () => {
    it('ignores a repeated consecutive hole corner', () => {
      const [first, second, third, fourth] = OVERLAPPING_HOLE as [Point, Point, Point, Point]

      const pieces = subtractConvexPolygon(SQUARE, [first, second, second, third, fourth])

      expectDisjointPiecesCoveringOutsideOfHole(pieces)
    })

    it('treats a hole closed by repeating its first corner like the open ring', () => {
      const closedRing = [...OVERLAPPING_HOLE, OVERLAPPING_HOLE[0] as Point]

      expectDisjointPiecesCoveringOutsideOfHole(subtractConvexPolygon(SQUARE, closedRing))
    })

    it('subtracts a clockwise hole the same as the counterclockwise hole', () => {
      const clockwise = OVERLAPPING_HOLE.slice().reverse()

      expectDisjointPiecesCoveringOutsideOfHole(subtractConvexPolygon(SQUARE, clockwise))
    })

    it.each([
      ['no corners', []],
      [
        'two corners',
        [
          { x: 0, y: 0 },
          { x: 4000, y: 4000 },
        ],
      ],
      [
        'collinear corners',
        [
          { x: 0, y: 0 },
          { x: 2000, y: 2000 },
          { x: 4000, y: 4000 },
        ],
      ],
    ])('returns no pieces for a polygon of %s', (_name, polygon) => {
      expect(subtractConvexPolygon(polygon, OVERLAPPING_HOLE)).toEqual([])
    })
  })

  it('splits any convex polygon into pieces that, with the part under the hole, add up to it', () => {
    fc.assert(
      fc.property(convexPolygonArbitrary, convexPolygonArbitrary, (polygon, hole) => {
        const pieces = subtractConvexPolygon(polygon, hole)
        const covered = polygonArea(clippedToHole(polygon, hole))

        const whole = polygonArea(polygon)
        expect(Math.abs(whole - (areaSum(pieces) + covered))).toBeLessThanOrEqual(
          whole * AREA_RELATIVE_TOLERANCE,
        )
        for (const [index, piece] of pieces.entries()) {
          for (const other of pieces.slice(index + 1)) {
            expect(overlapOf(piece, other)).toEqual([])
          }
        }
      }),
      { numRuns: RUNS, seed: SEED },
    )
  })
})

describe('subtracting a convex polygon with corners that drift, backtrack, or repeat out of order', () => {
  const [a, b, c, d] = OVERLAPPING_HOLE as [Point, Point, Point, Point]
  const MICROMETER_MM = 0.001
  const nudged = (corner: Point, dx: number, dy = 0): Point => ({
    x: corner.x + dx,
    y: corner.y + dy,
  })

  it.each([
    [
      'a closing corner a couple of micrometers off the first',
      [a, b, c, d, nudged(a, 1.8 * MICROMETER_MM)],
    ],
    [
      'a seam that drifts in two steps within tolerance',
      [a, b, c, d, nudged(a, 1.8 * MICROMETER_MM), nudged(a, 0.9 * MICROMETER_MM)],
    ],
    [
      'a corner that backtracks by less than the tolerance',
      [
        a,
        nudged(b, 0.9 * MICROMETER_MM),
        nudged(b, -0.2 * MICROMETER_MM, 0.3 * MICROMETER_MM),
        c,
        d,
      ],
    ],
    ['a corner that backtracks along a side', [a, b, { x: 4000, y: 1000 }, c, d]],
    ['the first corner repeated after the third', [a, b, c, a, d]],
    ['the first corner repeated after the second', [a, b, a, c, d]],
  ])('subtracts a hole with %s the same as the clean hole', (_name, hole) => {
    expectDisjointPiecesCoveringOutsideOfHole(subtractConvexPolygon(SQUARE, hole))
  })
})
