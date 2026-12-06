import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { clipConvexPolygon, halfPlaneLeftOf, type HalfPlane } from './convex-clip'
import { polygonArea } from './polygon'
import { DERIVED_COORDINATE_GRID_MM } from './tolerance'

const SQUARE: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 4000 },
  { x: 0, y: 4000 },
]
const CORNER_TOLERANCE_DIGITS = 6

function rightOf(x: number): HalfPlane {
  return { normal: { x: 1, y: 0 }, offset: x }
}

function isSameLoop(actual: readonly Point[], expected: readonly Point[]): boolean {
  if (actual.length !== expected.length) return false
  const isSamePoint = (a: Point, b: Point): boolean =>
    Math.abs(a.x - b.x) < 10 ** -CORNER_TOLERANCE_DIGITS &&
    Math.abs(a.y - b.y) < 10 ** -CORNER_TOLERANCE_DIGITS
  return actual.some((_, shift) =>
    expected.every((corner, index) =>
      isSamePoint(actual[(index + shift) % actual.length] as Point, corner),
    ),
  )
}

describe('clipping a convex polygon by a half-plane', () => {
  it('keeps the part of a square on the inner side of a vertical line, still counterclockwise', () => {
    const clipped = clipConvexPolygon(SQUARE, rightOf(1000))

    expect(
      isSameLoop(clipped, [
        { x: 1000, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 4000 },
        { x: 1000, y: 4000 },
      ]),
    ).toBe(true)
    expect(polygonArea(clipped)).toBeCloseTo(3000 * 4000)
  })

  it('gives the same result for a normal that is not a unit vector', () => {
    const scaled = clipConvexPolygon(SQUARE, { normal: { x: 2, y: 0 }, offset: 2000 })

    expect(scaled).toEqual(clipConvexPolygon(SQUARE, rightOf(1000)))
  })

  it('cuts a square along a diagonal into a triangle', () => {
    const clipped = clipConvexPolygon(SQUARE, { normal: { x: 1, y: 1 }, offset: 4000 })

    expect(
      isSameLoop(clipped, [
        { x: 4000, y: 0 },
        { x: 4000, y: 4000 },
        { x: 0, y: 4000 },
      ]),
    ).toBe(true)
  })

  it('returns the four corners when the half-plane holds the whole square', () => {
    expect(clipConvexPolygon(SQUARE, rightOf(-1000))).toEqual(SQUARE)
  })

  it('returns nothing when the half-plane holds none of the square', () => {
    expect(clipConvexPolygon(SQUARE, rightOf(5000))).toEqual([])
  })

  it('returns nothing when the half-plane touches the square only along one edge', () => {
    expect(clipConvexPolygon(SQUARE, rightOf(4000))).toEqual([])
  })

  it('counts a corner within the length tolerance of the line as on it and adds no corner beside it', () => {
    expect(clipConvexPolygon(SQUARE, rightOf(0.0004))).toEqual(SQUARE)
  })

  it('keeps a clockwise square clockwise', () => {
    const clockwise = [...SQUARE].reverse()

    const clipped = clipConvexPolygon(clockwise, rightOf(1000))

    expect(clipped).toHaveLength(4)
    expect(polygonArea(clipped)).toBeCloseTo(-3000 * 4000)
  })

  it('snaps a new corner to the grid of derived coordinates', () => {
    const triangle: Point[] = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 0, y: 1000 },
    ]

    const clipped = clipConvexPolygon(triangle, rightOf(1000))

    const corner = clipped.find((point) => point.x === 1000 && point.y > 0)
    expect(corner?.y).toBeCloseTo(666.666667, CORNER_TOLERANCE_DIGITS)
    const steps = (corner?.y ?? Number.NaN) / DERIVED_COORDINATE_GRID_MM
    expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-3)
  })

  it('holds the points to the left of a directed line', () => {
    const left = halfPlaneLeftOf({ x: 0, y: 0 }, { x: 4000, y: 0 })

    const side = (point: Point): number => left.normal.x * point.x + left.normal.y * point.y
    expect(side({ x: 1, y: 1 })).toBeGreaterThanOrEqual(left.offset)
    expect(side({ x: 1, y: -1 })).toBeLessThan(left.offset)
  })
})
