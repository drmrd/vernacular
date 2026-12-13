import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import type { PlanBounds } from './plan-bounds'
import {
  boundsInsidePolygon,
  hitInsidePolygon,
  hitNearPolygon,
  hitNearSegments,
  polygonCrossesBounds,
  segmentCrossesBounds,
} from './plan-hit'

const SQUARE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 1000, y: 1000 },
  { x: 0, y: 1000 },
]

const SQUARE_TURNED_45_DEGREES: readonly Point[] = [
  { x: 1000, y: 0 },
  { x: 2000, y: 1000 },
  { x: 1000, y: 2000 },
  { x: 0, y: 1000 },
]

const RECT: PlanBounds = { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } }

describe('hitInsidePolygon', () => {
  it('gives 0 inside a rotated rectangle', () => {
    expect(hitInsidePolygon({ x: 1000, y: 1000 }, SQUARE_TURNED_45_DEGREES)).toBe(0)
  })

  it('gives null in the corner of the bounding box that lies outside the rectangle', () => {
    expect(hitInsidePolygon({ x: 100, y: 100 }, SQUARE_TURNED_45_DEGREES)).toBeNull()
  })
})

describe('hitNearPolygon', () => {
  const tolerance = 50

  it('gives 0 inside', () => {
    expect(hitNearPolygon({ x: 500, y: 500 }, SQUARE, tolerance)).toBe(0)
  })

  it('gives the distance outside an edge within the tolerance', () => {
    expect(hitNearPolygon({ x: 1030, y: 500 }, SQUARE, tolerance)).toBeCloseTo(30)
  })

  it('gives null beyond the tolerance', () => {
    expect(hitNearPolygon({ x: 1100, y: 500 }, SQUARE, tolerance)).toBeNull()
  })

  it('gives the distance outside the closing edge from the last vertex back to the first', () => {
    expect(hitNearPolygon({ x: -30, y: 500 }, SQUARE, tolerance)).toBeCloseTo(30)
  })
})

describe('hitNearSegments', () => {
  const segments: readonly (readonly [Point, Point])[] = [
    [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
    ],
    [
      { x: 0, y: 500 },
      { x: 1000, y: 500 },
    ],
  ]
  const tolerance = 100

  it('gives the distance to the nearest of several segments', () => {
    expect(hitNearSegments({ x: 500, y: 430 }, segments, tolerance)).toBeCloseTo(70)
  })

  it('gives exactly the tolerance at the tolerance', () => {
    expect(hitNearSegments({ x: 500, y: -100 }, segments, tolerance)).toBe(tolerance)
  })

  it('gives null beyond the tolerance', () => {
    expect(hitNearSegments({ x: 500, y: -101 }, segments, tolerance)).toBeNull()
  })

  it('gives null for no segments', () => {
    expect(hitNearSegments({ x: 0, y: 0 }, [], tolerance)).toBeNull()
  })
})

describe('segmentCrossesBounds', () => {
  it('is true for a segment through the rectangle', () => {
    expect(segmentCrossesBounds({ x: -500, y: 500 }, { x: 1500, y: 500 }, RECT)).toBe(true)
  })

  it('is true for a segment that touches an edge', () => {
    expect(segmentCrossesBounds({ x: -500, y: 500 }, { x: 0, y: 500 }, RECT)).toBe(true)
  })

  it('is true for a segment inside the rectangle', () => {
    expect(segmentCrossesBounds({ x: 200, y: 200 }, { x: 800, y: 800 }, RECT)).toBe(true)
  })

  it('is false for a horizontal segment wholly above the rectangle', () => {
    expect(segmentCrossesBounds({ x: -500, y: -100 }, { x: 1500, y: -100 }, RECT)).toBe(false)
  })

  it('is false for a vertical segment wholly to the left of the rectangle', () => {
    expect(segmentCrossesBounds({ x: -100, y: -500 }, { x: -100, y: 1500 }, RECT)).toBe(false)
  })

  it('is true for a horizontal segment lying on the top edge of the rectangle', () => {
    expect(segmentCrossesBounds({ x: 200, y: 0 }, { x: 800, y: 0 }, RECT)).toBe(true)
  })

  it('is false for a diagonal segment that passes a corner while its bounding box overlaps', () => {
    expect(segmentCrossesBounds({ x: 900, y: 1300 }, { x: 1300, y: 900 }, RECT)).toBe(false)
  })
})

describe('polygonCrossesBounds', () => {
  it('is true when an edge crosses the rectangle', () => {
    const triangle: readonly Point[] = [
      { x: -500, y: 500 },
      { x: 1500, y: 500 },
      { x: 500, y: 3000 },
    ]
    expect(polygonCrossesBounds(triangle, RECT)).toBe(true)
  })

  it('is true when the rectangle lies inside the polygon', () => {
    const large: readonly Point[] = [
      { x: -5000, y: -5000 },
      { x: 5000, y: -5000 },
      { x: 5000, y: 5000 },
      { x: -5000, y: 5000 },
    ]
    expect(polygonCrossesBounds(large, RECT)).toBe(true)
  })

  it('is true when the polygon lies inside the rectangle', () => {
    const small: readonly Point[] = [
      { x: 200, y: 200 },
      { x: 400, y: 200 },
      { x: 400, y: 400 },
      { x: 200, y: 400 },
    ]
    expect(polygonCrossesBounds(small, RECT)).toBe(true)
  })

  it('is false when the polygon and the rectangle are apart', () => {
    const apart: readonly Point[] = [
      { x: 3000, y: 3000 },
      { x: 4000, y: 3000 },
      { x: 4000, y: 4000 },
      { x: 3000, y: 4000 },
    ]
    expect(polygonCrossesBounds(apart, RECT)).toBe(false)
  })
})

describe('boundsInsidePolygon', () => {
  it('is true for a rectangle wholly inside the polygon', () => {
    const inside: PlanBounds = { min: { x: 200, y: 200 }, max: { x: 800, y: 800 } }

    expect(boundsInsidePolygon(inside, SQUARE)).toBe(true)
  })

  it('is false for a rectangle wholly outside the polygon with no edge meeting it', () => {
    const apart: PlanBounds = { min: { x: 3000, y: 3000 }, max: { x: 4000, y: 4000 } }

    expect(boundsInsidePolygon(apart, SQUARE)).toBe(false)
  })

  it('is false for a rectangle that meets only the closing edge from the last vertex to the first', () => {
    const squareClosingOnTheRight: readonly Point[] = [
      { x: 1000, y: 1000 },
      { x: 0, y: 1000 },
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
    ]
    const overTheClosingEdge: PlanBounds = { min: { x: 900, y: 400 }, max: { x: 1100, y: 600 } }

    expect(boundsInsidePolygon(overTheClosingEdge, squareClosingOnTheRight)).toBe(false)
  })

  it('is false for a rectangle that contains the whole polygon', () => {
    const around: PlanBounds = { min: { x: -500, y: -500 }, max: { x: 1500, y: 1500 } }

    expect(boundsInsidePolygon(around, SQUARE)).toBe(false)
  })
})
