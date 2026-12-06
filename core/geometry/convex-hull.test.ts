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

    expect(hull).toHaveLength(5)
    expect(hull).not.toContainEqual({ x: 2000, y: 2000 })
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

  it('leaves out a point within the length tolerance of a side', () => {
    const nearSide = { x: 2000, y: LENGTH_TOLERANCE_MM / 2 }

    const hull = convexHull([...RECTANGLE_CORNERS, nearSide])

    expect(sameCyclicOrder(hull, RECTANGLE_CORNERS)).toBe(true)
  })
})
