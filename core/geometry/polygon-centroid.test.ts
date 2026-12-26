import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { polygonCentroid } from './polygon'

const MATCH_DIGITS = 2

function expectPointCloseTo(actual: Point, expected: Point): void {
  expect(actual.x, 'x').toBeCloseTo(expected.x, MATCH_DIGITS)
  expect(actual.y, 'y').toBeCloseTo(expected.y, MATCH_DIGITS)
}

function movedBy(polygon: readonly Point[], offset: Point): Point[] {
  return polygon.map((corner) => ({ x: corner.x + offset.x, y: corner.y + offset.y }))
}

const RECTANGLE_WITH_EXTRA_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 4000 },
  { x: 9000, y: 4000 },
  { x: 8000, y: 4000 },
  { x: 7000, y: 4000 },
  { x: 0, y: 4000 },
]

const L_SHAPE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 1200 },
  { x: 1200, y: 1200 },
  { x: 1200, y: 6000 },
  { x: 0, y: 6000 },
]
const L_AREA_CENTROID: Point = { x: 1933.33, y: 1933.33 }
const FAR_AWAY: Point = { x: 1e6, y: -1e6 }

describe('polygonCentroid of a polygon with area', () => {
  it('ignores extra corners along a side', () => {
    expectPointCloseTo(polygonCentroid(RECTANGLE_WITH_EXTRA_CORNERS), { x: 5000, y: 2000 })
  })

  it('gives the centroid of the area of an L, not the mean of its corners', () => {
    expectPointCloseTo(polygonCentroid(L_SHAPE), L_AREA_CENTROID)
  })

  it.each([
    { winding: 'counter-clockwise', corners: L_SHAPE },
    { winding: 'clockwise', corners: [...L_SHAPE].reverse() },
  ])('gives the same point for a $winding outline', ({ corners }) => {
    expectPointCloseTo(polygonCentroid(corners), L_AREA_CENTROID)
  })

  it('moves with the polygon, however far from the origin', () => {
    expectPointCloseTo(polygonCentroid(movedBy(L_SHAPE, FAR_AWAY)), {
      x: L_AREA_CENTROID.x + FAR_AWAY.x,
      y: L_AREA_CENTROID.y + FAR_AWAY.y,
    })
  })

  it('gives exact numbers for a rectangle with whole coordinates', () => {
    const rectangle = [
      { x: 1_000_001, y: -999_999 },
      { x: 1_004_001, y: -999_999 },
      { x: 1_004_001, y: -996_999 },
      { x: 1_000_001, y: -996_999 },
    ]

    expect(polygonCentroid(rectangle)).toEqual({ x: 1_002_001, y: -998_499 })
  })
})

describe('polygonCentroid of a polygon with no area', () => {
  it('gives the mean of two corners', () => {
    const segment = [
      { x: 0, y: 0 },
      { x: 4000, y: 2000 },
    ]

    expect(polygonCentroid(segment)).toEqual({ x: 2000, y: 1000 })
  })

  it('gives the mean of corners that all lie on one line', () => {
    const flat = [
      { x: 0, y: 0 },
      { x: 1000, y: 1000 },
      { x: 5000, y: 5000 },
    ]

    expect(polygonCentroid(flat)).toEqual({ x: 2000, y: 2000 })
  })

  it('gives the mean of the corners of a sliver thinner than the length tolerance', () => {
    const sliver = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 9000, y: 0 },
      { x: 9000, y: 0.001 },
      { x: 0, y: 0.001 },
    ]

    expect(polygonCentroid(sliver).x).toBeCloseTo(3800, MATCH_DIGITS)
  })

  it('gives the origin for the empty polygon', () => {
    expect(polygonCentroid([])).toEqual({ x: 0, y: 0 })
  })
})
