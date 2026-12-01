import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { insetPolygon, outsetPolygon, pointInPolygon, polygonArea } from './polygon'

describe('polygonArea', () => {
  it('returns the signed shoelace area, positive for counter-clockwise winding', () => {
    const counterClockwiseRectangle = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
      { x: 0, y: 3000 },
    ]

    expect(polygonArea(counterClockwiseRectangle)).toBe(12_000_000)
  })

  it('negates the signed area for clockwise winding of the same rectangle', () => {
    const clockwiseRectangle = [
      { x: 0, y: 0 },
      { x: 0, y: 3000 },
      { x: 4000, y: 3000 },
      { x: 4000, y: 0 },
    ]

    expect(polygonArea(clockwiseRectangle)).toBe(-12_000_000)
  })
})

describe('pointInPolygon', () => {
  const rectangle = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 3000 },
    { x: 0, y: 3000 },
  ]

  it('classifies a point strictly inside the polygon as inside', () => {
    expect(pointInPolygon({ x: 2000, y: 1500 }, rectangle)).toBe(true)
  })

  it('classifies a point outside the polygon as outside', () => {
    expect(pointInPolygon({ x: 5000, y: 1500 }, rectangle)).toBe(false)
  })

  it('counts a point lying on an edge as inside', () => {
    // Documented boundary rule: a point on an edge counts as inside.
    expect(pointInPolygon({ x: 2000, y: 0 }, rectangle)).toBe(true)
  })

  it('classifies a point in the reflex notch of an L-shaped polygon as outside', () => {
    const lShape = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 2000 },
      { x: 2000, y: 2000 },
      { x: 2000, y: 4000 },
      { x: 0, y: 4000 },
    ]

    expect(pointInPolygon({ x: 3000, y: 3000 }, lShape)).toBe(false)
    expect(pointInPolygon({ x: 1000, y: 3000 }, lShape)).toBe(true)
  })
})

function regularHexagon(radius: number): Point[] {
  return Array.from({ length: 6 }, (_, corner) => ({
    x: radius * Math.cos((Math.PI / 3) * corner),
    y: radius * Math.sin((Math.PI / 3) * corner),
  }))
}

function expectCornersCloseTo(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((corner, index) => {
    expect(actual[index]?.x, `x of corner ${index}`).toBeCloseTo(corner.x, 3)
    expect(actual[index]?.y, `y of corner ${index}`).toBeCloseTo(corner.y, 3)
  })
}

const exactlyStraightRing: Point[] = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 0, y: 3000 },
]

describe('insetPolygon', () => {
  const counterClockwiseRectangle: Point[] = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 600 },
    { x: 0, y: 600 },
  ]

  const containsCorner = (corners: readonly Point[], expected: Point): boolean =>
    corners.some((corner) => corner.x === expected.x && corner.y === expected.y)

  it('insets a counter-clockwise rectangle uniformly toward its interior', () => {
    const inset = insetPolygon(counterClockwiseRectangle, [57, 57, 57, 57])

    expect(inset).toEqual([
      { x: 57, y: 57 },
      { x: 943, y: 57 },
      { x: 943, y: 543 },
      { x: 57, y: 543 },
    ])
  })

  it('insets toward the interior regardless of input winding by normalizing it', () => {
    const clockwiseRectangle: Point[] = [
      { x: 0, y: 0 },
      { x: 0, y: 600 },
      { x: 1000, y: 600 },
      { x: 1000, y: 0 },
    ]

    const inset = insetPolygon(clockwiseRectangle, [57, 57, 57, 57])

    expect(inset).toHaveLength(4)
    expect(containsCorner(inset, { x: 57, y: 57 })).toBe(true)
    expect(containsCorner(inset, { x: 943, y: 57 })).toBe(true)
    expect(containsCorner(inset, { x: 943, y: 543 })).toBe(true)
    expect(containsCorner(inset, { x: 57, y: 543 })).toBe(true)
  })

  it('insets each edge inward by its own offset when offsets differ', () => {
    const inset = insetPolygon(counterClockwiseRectangle, [100, 50, 100, 50])

    expect(inset).toEqual([
      { x: 50, y: 100 },
      { x: 950, y: 100 },
      { x: 950, y: 500 },
      { x: 50, y: 500 },
    ])
  })

  it('bevels a near-straight joint of two different offsets instead of a far corner', () => {
    const nearlyStraightRing: Point[] = [
      { x: 0, y: 0 },
      { x: 2000, y: 0.001 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
      { x: 0, y: 3000 },
    ]

    const inset = insetPolygon(nearlyStraightRing, [150, 225, 50, 50, 50])

    expectCornersCloseTo(inset, [
      { x: 50, y: 150.000025 },
      { x: 1999.999925, y: 150.001 },
      { x: 2000.000113, y: 225.001 },
      { x: 3950, y: 225.000025 },
      { x: 3950, y: 2950 },
      { x: 50, y: 2950 },
    ])
  })

  it('keeps the miter at an acute corner even past the miter limit', () => {
    const apexAngle = (10 * Math.PI) / 180
    const acuteTriangle: Point[] = [
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
      { x: 6000 * Math.cos(apexAngle), y: 6000 * Math.sin(apexAngle) },
    ]

    const inset = insetPolygon(acuteTriangle, [100, 100, 100])

    expect(inset).toHaveLength(3)
    expect(inset[0]?.x).toBeCloseTo(100 / Math.tan(apexAngle / 2), 3)
    expect(inset[0]?.y).toBeCloseTo(100, 3)
  })
  it('miters the corner where a very short edge turns by a clear angle', () => {
    const turn = 0.05
    const shortEdgeEnd = { x: 4000 + 0.01 * Math.cos(turn), y: 0.01 * Math.sin(turn) }
    const ringWithShortEdge: Point[] = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      shortEdgeEnd,
      { x: shortEdgeEnd.x, y: 3000 },
      { x: 0, y: 3000 },
    ]

    const inset = insetPolygon(ringWithShortEdge, [10, 10, 10, 10, 10])

    expect(inset).toHaveLength(5)
    expect(inset[1]?.x).toBeCloseTo(4000 - 10 * Math.tan(turn / 2), 3)
    expect(inset[1]?.y).toBeCloseTo(10, 3)
  })

  it('keeps one corner where two zero offsets meet at a forward turn', () => {
    const hexagon = regularHexagon(1000)

    const inset = insetPolygon(hexagon, [0, 0, 0, 0, 0, 0])

    expectCornersCloseTo(inset, hexagon)
  })

  it('steps between the two faces at an exactly straight joint of two different offsets', () => {
    const inset = insetPolygon(exactlyStraightRing, [150, 225, 50, 50, 50])

    expect(inset).toEqual([
      { x: 50, y: 150 },
      { x: 2000, y: 150 },
      { x: 2000, y: 225 },
      { x: 3950, y: 225 },
      { x: 3950, y: 2950 },
      { x: 50, y: 2950 },
    ])
    expect(polygonArea(inset)).toBe(10_773_750)
  })

  it('keeps one corner at an exactly straight joint of equal offsets', () => {
    const inset = insetPolygon(exactlyStraightRing, [150, 150, 50, 50, 50])

    expect(inset).toEqual([
      { x: 50, y: 150 },
      { x: 2000, y: 150 },
      { x: 3950, y: 150 },
      { x: 3950, y: 2950 },
      { x: 50, y: 2950 },
    ])
  })
})

describe('outsetPolygon', () => {
  const counterClockwiseRectangle: Point[] = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 600 },
    { x: 0, y: 600 },
  ]

  const containsCorner = (corners: readonly Point[], expected: Point): boolean =>
    corners.some((corner) => corner.x === expected.x && corner.y === expected.y)

  it('outsets a counter-clockwise rectangle uniformly toward its exterior', () => {
    const outset = outsetPolygon(counterClockwiseRectangle, [57, 57, 57, 57])

    expect(outset).toEqual([
      { x: -57, y: -57 },
      { x: 1057, y: -57 },
      { x: 1057, y: 657 },
      { x: -57, y: 657 },
    ])
  })

  it('outsets toward the exterior regardless of input winding by normalizing it', () => {
    const clockwiseRectangle: Point[] = [
      { x: 0, y: 0 },
      { x: 0, y: 600 },
      { x: 1000, y: 600 },
      { x: 1000, y: 0 },
    ]

    const outset = outsetPolygon(clockwiseRectangle, [57, 57, 57, 57])

    expect(outset).toHaveLength(4)
    expect(containsCorner(outset, { x: -57, y: -57 })).toBe(true)
    expect(containsCorner(outset, { x: 1057, y: -57 })).toBe(true)
    expect(containsCorner(outset, { x: 1057, y: 657 })).toBe(true)
    expect(containsCorner(outset, { x: -57, y: 657 })).toBe(true)
  })

  it('outsets each edge outward by its own offset when offsets differ', () => {
    const outset = outsetPolygon(counterClockwiseRectangle, [100, 50, 100, 50])

    expect(outset).toEqual([
      { x: -50, y: -100 },
      { x: 1050, y: -100 },
      { x: 1050, y: 700 },
      { x: -50, y: 700 },
    ])
  })

  it('snaps corners to exact coordinates when one edge is outset and the rest are shared', () => {
    // ADR-0129 shared-edge case: one perimeter edge takes a nonzero half-thickness
    // outward offset while the three shared edges keep a zero outward offset. The
    // shifted-line intersection must land on the exact corner, free of sub-tolerance
    // IEEE-754 noise, so abutting room slabs meet on identical coordinates.
    const square: Point[] = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 3000 },
      { x: 0, y: 3000 },
    ]

    const outset = outsetPolygon(square, [100, 0, 0, 0])

    expect(outset).toEqual([
      { x: 0, y: -100 },
      { x: 3000, y: -100 },
      { x: 3000, y: 3000 },
      { x: 0, y: 3000 },
    ])
  })

  it('keeps one corner where two shared edges of a hexagonal room meet', () => {
    const hexagon = regularHexagon(1000)

    const outset = outsetPolygon(hexagon, [100, 0, 0, 0, 0, 0])

    expectCornersCloseTo(outset, [
      { x: 1057.735027, y: 100 },
      { x: 615.470054, y: 866.025404 },
      ...hexagon.slice(2),
    ])
  })

  it('steps between the two outer faces at an exactly straight joint of two different offsets', () => {
    const outset = outsetPolygon(exactlyStraightRing, [150, 225, 50, 50, 50])

    expect(outset).toEqual([
      { x: -50, y: -150 },
      { x: 2000, y: -150 },
      { x: 2000, y: -225 },
      { x: 4050, y: -225 },
      { x: 4050, y: 3050 },
      { x: -50, y: 3050 },
    ])
  })

  it('measures the miter limit by the larger offset magnitude at a corner', () => {
    const ring: Point[] = [
      { x: 0, y: 0 },
      { x: 2000, y: 0 },
      { x: 3000, y: 1000 },
      { x: 3000, y: 2000 },
      { x: -1000, y: 2000 },
      { x: -1000, y: 1000 },
    ]

    const outset = outsetPolygon(ring, [100, 0, 0, 0, 0, 0])

    expect(outset).toEqual([{ x: 100, y: -100 }, { x: 1900, y: -100 }, ...ring.slice(2)])
  })
})
