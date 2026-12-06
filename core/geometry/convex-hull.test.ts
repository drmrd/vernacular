import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { convexHull } from './convex-hull'
import { LENGTH_TOLERANCE_MM } from './tolerance'

function signedArea(polygon: readonly Point[]): number {
  let twiceArea = 0
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length]!
    twiceArea += a.x * b.y - b.x * a.y
  })
  return twiceArea / 2
}

function sameCyclicOrder(actual: readonly Point[], expected: readonly Point[]): boolean {
  if (actual.length !== expected.length) return false
  return actual.some((_, shift) =>
    expected.every((corner, index) => {
      const candidate = actual[(index + shift) % actual.length]!
      return candidate.x === corner.x && candidate.y === corner.y
    }),
  )
}

function sameCyclicOrderWithinTolerance(
  actual: readonly Point[],
  expected: readonly Point[],
): boolean {
  if (actual.length !== expected.length) return false
  return actual.some((_, shift) =>
    expected.every((corner, index) => {
      const candidate = actual[(index + shift) % actual.length]!
      return Math.hypot(candidate.x - corner.x, candidate.y - corner.y) <= LENGTH_TOLERANCE_MM
    }),
  )
}

const RECTANGLE_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 0, y: 3000 },
]

describe('convexHull', () => {
  it('returns the corners of a rectangle counterclockwise, whatever the input order', () => {
    const scrambled: Point[] = [
      { x: 4000, y: 3000 },
      { x: 2000, y: 0 },
      { x: 0, y: 0 },
      { x: 2000, y: 1500 },
      { x: 0, y: 3000 },
      { x: 4000, y: 0 },
    ]

    const hull = convexHull(scrambled)

    expect(sameCyclicOrder(hull, RECTANGLE_CORNERS)).toBe(true)
    expect(signedArea(hull)).toBeGreaterThan(0)
  })

  it('counts points that coincide once', () => {
    const doubled = [...RECTANGLE_CORNERS, { x: 0, y: 0 }, { x: 4000, y: 3000 }]

    expect(convexHull(doubled)).toHaveLength(4)
  })

  it('gives five corners for the six corners of an L', () => {
    const lShape: Point[] = [
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
      { x: 6000, y: 2000 },
      { x: 2000, y: 2000 },
      { x: 2000, y: 5000 },
      { x: 0, y: 5000 },
    ]

    const hull = convexHull(lShape)

    expect(hull).not.toContainEqual({ x: 2000, y: 2000 })
    expect(
      sameCyclicOrder(hull, [
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 2000 },
        { x: 2000, y: 5000 },
        { x: 0, y: 5000 },
      ]),
    ).toBe(true)
  })

  it('gives no hull for two points', () => {
    expect(
      convexHull([
        { x: 0, y: 0 },
        { x: 1000, y: 1000 },
      ]),
    ).toEqual([])
  })

  it('gives no hull for points on one line', () => {
    const collinear: Point[] = [0, 1000, 2000, 3000, 4000].map((x) => ({ x, y: x / 2 }))

    expect(convexHull(collinear)).toEqual([])
  })
})

describe('convexHull at the length tolerance', () => {
  it('leaves out a point just outside a side but within the length tolerance', () => {
    const nearSide = { x: 2000, y: -LENGTH_TOLERANCE_MM / 2 }

    const hull = convexHull([...RECTANGLE_CORNERS, nearSide])

    expect(sameCyclicOrder(hull, RECTANGLE_CORNERS)).toBe(true)
  })

  it('keeps a point just outside a side by more than the length tolerance', () => {
    const beyondSide = { x: 2000, y: -2 * LENGTH_TOLERANCE_MM }

    const hull = convexHull([...RECTANGLE_CORNERS, beyondSide])

    expect(hull).toHaveLength(5)
    expect(hull).toContainEqual(beyondSide)
  })

  it('counts points that coincide within the length tolerance once', () => {
    const nearCorner = { x: 4000, y: LENGTH_TOLERANCE_MM / 2 }

    const hull = convexHull([...RECTANGLE_CORNERS, nearCorner])

    expect(sameCyclicOrderWithinTolerance(hull, RECTANGLE_CORNERS)).toBe(true)
  })

  it('counts coincident points once even when other points sort between them', () => {
    const nearCorner = { x: LENGTH_TOLERANCE_MM / 2, y: 0 }

    const hull = convexHull([...RECTANGLE_CORNERS, nearCorner])

    expect(sameCyclicOrderWithinTolerance(hull, RECTANGLE_CORNERS)).toBe(true)
  })

  it('gives no hull when every point coincides', () => {
    const cluster: Point[] = [
      { x: 500, y: 500 },
      { x: 500, y: 500 },
      { x: 500 + LENGTH_TOLERANCE_MM / 2, y: 500 },
    ]

    expect(convexHull(cluster)).toEqual([])
  })
})

describe('convexHull with noisy and near-coincident points', () => {
  it('keeps every real corner of a side that is vertical up to floating-point noise', () => {
    const noisy: Point[] = [
      { x: 1e-9, y: 0 },
      { x: 2e-9, y: 1500 },
      { x: 0, y: 3000 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
    ]

    const hull = convexHull(noisy)

    expect(
      sameCyclicOrder(hull, [
        { x: 1e-9, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ]),
    ).toBe(true)
  })

  it('keeps the corner at the foot of a noisy side of an L', () => {
    const noisyL: Point[] = [
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
      { x: 6000, y: 2000 },
      { x: 2000, y: 2000 },
      { x: 2000, y: 5000 },
      { x: -1e-9, y: 5000 },
      { x: 1e-9, y: 2500 },
    ]

    const hull = convexHull(noisyL)

    expect(
      sameCyclicOrder(hull, [
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 2000 },
        { x: 2000, y: 5000 },
        { x: -1e-9, y: 5000 },
      ]),
    ).toBe(true)
  })

  it('keeps the corner of a noisy side that has a point in the middle of it', () => {
    const rectangleWithMidpoint: Point[] = [
      { x: 1e-9, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
      { x: 1e-9, y: 3000 },
      { x: 0, y: 1500 },
    ]

    const hull = convexHull(rectangleWithMidpoint)

    expect(
      sameCyclicOrder(hull, [
        { x: 1e-9, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 1e-9, y: 3000 },
      ]),
    ).toBe(true)
  })

  it('leaves out the first corner in sort order when it is within tolerance of its neighbors', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 0.0006, y: -3000 },
      { x: 0.0006, y: 3000 },
      { x: 5000, y: 0 },
    ])

    expect(
      sameCyclicOrder(hull, [
        { x: 0.0006, y: -3000 },
        { x: 5000, y: 0 },
        { x: 0.0006, y: 3000 },
      ]),
    ).toBe(true)
  })

  it('leaves out the last corner in sort order when it is within tolerance of its neighbors', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 4999.9994, y: -3000 },
      { x: 4999.9994, y: 3000 },
      { x: 5000, y: 0 },
    ])

    expect(
      sameCyclicOrder(hull, [
        { x: 0, y: 0 },
        { x: 4999.9994, y: -3000 },
        { x: 4999.9994, y: 3000 },
      ]),
    ).toBe(true)
  })

  it('keeps the far end of a run of points that each coincide with the one before', () => {
    const run: Point[] = Array.from({ length: 12 }, (_, index) => ({ x: index * 0.0009, y: 0 }))
    const farEnd = run[run.length - 1]!
    const apex = { x: 0, y: 1000 }

    const hull = convexHull([...run, apex])

    expect(sameCyclicOrder(hull, [run[0]!, farEnd, apex])).toBe(true)
  })
})

describe('convexHull ordering and repeats', () => {
  it('gives the three corners of an exact triangle', () => {
    const triangle: Point[] = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 0, y: 3000 },
    ]

    expect(sameCyclicOrder(convexHull(triangle), triangle)).toBe(true)
  })

  it('orders points that share an x coordinate by y, whatever the input order', () => {
    const column = [
      { x: 0, y: 3000 },
      { x: 0, y: 1500 },
      { x: 0, y: 0 },
    ]
    const otherColumn = [
      { x: 4000, y: 3000 },
      { x: 4000, y: 1500 },
      { x: 4000, y: 0 },
    ]

    expect(sameCyclicOrder(convexHull([...column, ...otherColumn]), RECTANGLE_CORNERS)).toBe(true)
    expect(
      sameCyclicOrder(
        convexHull([...otherColumn.reverse(), ...column.reverse()]),
        RECTANGLE_CORNERS,
      ),
    ).toBe(true)
  })

  const BOTTOM_AND_LEFT_SIDES = [
    (offset: number): Point => ({ x: 2000, y: -offset }),
    (offset: number): Point => ({ x: -offset, y: 1500 }),
  ]
  const ALL_SIDES = [
    ...BOTTOM_AND_LEFT_SIDES,
    (offset: number): Point => ({ x: 4000 + offset, y: 1500 }),
    (offset: number): Point => ({ x: 2000, y: 3000 + offset }),
  ]

  it.each([
    { where: 'exactly at', scale: 1, sides: BOTTOM_AND_LEFT_SIDES, cornerCount: 4 },
    { where: 'just inside', scale: 0.9, sides: ALL_SIDES, cornerCount: 4 },
    { where: 'just outside', scale: 1.1, sides: ALL_SIDES, cornerCount: 5 },
  ])(
    'decides a point $where the length tolerance beyond a side',
    ({ scale, sides, cornerCount }) => {
      sides.forEach((pointBeyond) => {
        const hull = convexHull([...RECTANGLE_CORNERS, pointBeyond(LENGTH_TOLERANCE_MM * scale)])

        expect(hull).toHaveLength(cornerCount)
      })
    },
  )

  it('counts a corner given several times once, at either end of the sort order', () => {
    const repeated = RECTANGLE_CORNERS.flatMap((corner) => [corner, { ...corner }, { ...corner }])

    expect(sameCyclicOrder(convexHull(repeated), RECTANGLE_CORNERS)).toBe(true)
  })

  it('counts coincident points once at the first and last positions in sort order', () => {
    const nearFirst = { x: 0, y: LENGTH_TOLERANCE_MM / 2 }
    const nearLast = { x: 4000, y: 3000 - LENGTH_TOLERANCE_MM / 2 }

    const hull = convexHull([nearLast, ...RECTANGLE_CORNERS, nearFirst])

    expect(sameCyclicOrderWithinTolerance(hull, RECTANGLE_CORNERS)).toBe(true)
  })
})
