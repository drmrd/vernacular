import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { maximalRectangles } from './maximal-rectangles'
import { boundarySideLengths, isOneOverlappingGroup } from './rectangle-union'
import { OUTLINE_TOLERANCE_MM } from './tolerance'

const ROTATION_RADIANS = Math.PI / 6
const LENGTH_PRECISION_DIGITS = 3
const WIDE_MM = 10_000
const BAND_MM = 3_000
const TALL_MM = 6_000
const NARROW_MM = 4_000

function box(low: [number, number], high: [number, number]): Point[] {
  return [
    { x: low[0], y: low[1] },
    { x: high[0], y: low[1] },
    { x: high[0], y: high[1] },
    { x: low[0], y: high[1] },
  ]
}

function sides(polygons: Point[][]): number[] {
  return boundarySideLengths(maximalRectangles(polygons, OUTLINE_TOLERANCE_MM)).sort(
    (a, b) => a - b,
  )
}

function expectSides(actual: number[], expected: number[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((length, index) =>
    expect(actual[index]).toBeCloseTo(length, LENGTH_PRECISION_DIGITS),
  )
}

function rotated(polygon: Point[]): Point[] {
  const cos = Math.cos(ROTATION_RADIANS)
  const sin = Math.sin(ROTATION_RADIANS)
  return polygon.map(({ x, y }) => ({ x: x * cos - y * sin, y: x * sin + y * cos }))
}

const wideBar = box([0, 0], [WIDE_MM, BAND_MM])
const tallBar = box([0, 0], [NARROW_MM, TALL_MM])
const lSides = [BAND_MM, BAND_MM, NARROW_MM, TALL_MM, TALL_MM, WIDE_MM]

describe('isOneOverlappingGroup', () => {
  it('joins two rectangles that overlap with some area', () => {
    expect(isOneOverlappingGroup(maximalRectangles([wideBar, tallBar], OUTLINE_TOLERANCE_MM))).toBe(
      true,
    )
  })

  it('does not join rectangles that touch only at a corner', () => {
    const corner = box([WIDE_MM, BAND_MM], [WIDE_MM + NARROW_MM, BAND_MM + TALL_MM])
    expect(isOneOverlappingGroup([wideBar, corner])).toBe(false)
  })

  it('does not join rectangles that touch only along a side', () => {
    const beside = box([WIDE_MM, 0], [WIDE_MM + NARROW_MM, TALL_MM])
    expect(isOneOverlappingGroup([wideBar, beside])).toBe(false)
  })

  it('treats a single rectangle as one group', () => {
    expect(isOneOverlappingGroup([wideBar])).toBe(true)
  })

  it('treats an empty list as one group, which the module does not document', () => {
    expect(isOneOverlappingGroup([])).toBe(true)
  })
})

describe('boundarySideLengths', () => {
  it('gives the four sides of a single rectangle', () => {
    expectSides(sides([wideBar]), [BAND_MM, BAND_MM, WIDE_MM, WIDE_MM])
  })

  it('gives no sides for an empty list, which the module does not document', () => {
    expect(boundarySideLengths([])).toEqual([])
  })

  it('gives the six sides of an L', () => {
    expectSides(sides([wideBar, tallBar]), lSides)
  })

  it('gives the eight sides of a U', () => {
    const left = box([0, 0], [BAND_MM, 8_000])
    const right = box([7_000, 0], [WIDE_MM, 8_000])
    const base = box([0, 0], [WIDE_MM, 2_000])
    expectSides(
      sides([left, right, base]),
      [3_000, 3_000, 4_000, 6_000, 6_000, 8_000, 8_000, 10_000],
    )
  })

  it('gives the twelve sides of a plus', () => {
    const across = box([0, 4_000], [WIDE_MM, 7_000])
    const upright = box([3_500, 0], [6_500, 11_000])
    expectSides(
      sides([across, upright]),
      [3_000, 3_000, 3_000, 3_000, 3_500, 3_500, 3_500, 3_500, 4_000, 4_000, 4_000, 4_000],
    )
  })

  it('gives the eight sides of a T', () => {
    const bar = box([0, 6_000], [WIDE_MM, 9_000])
    const stem = box([3_500, 0], [6_500, 7_000])
    expectSides(sides([bar, stem]), [3_000, 3_000, 3_000, 3_500, 3_500, 6_000, 6_000, 10_000])
  })

  it('counts the courtyard sides of a square ring', () => {
    const strips = [
      box([0, 0], [WIDE_MM, BAND_MM]),
      box([0, 7_000], [WIDE_MM, WIDE_MM]),
      box([0, 0], [BAND_MM, WIDE_MM]),
      box([7_000, 0], [WIDE_MM, WIDE_MM]),
    ]
    expectSides(sides(strips), [
      NARROW_MM,
      NARROW_MM,
      NARROW_MM,
      NARROW_MM,
      WIDE_MM,
      WIDE_MM,
      WIDE_MM,
      WIDE_MM,
    ])
  })

  it('gives the same side lengths for an L rotated by 30 degrees', () => {
    const lengths = sides([rotated(wideBar), rotated(tallBar)])
    expect(lengths).toHaveLength(lSides.length)
    lengths.forEach((length, index) =>
      expect(length).toBeCloseTo(lSides[index] as number, LENGTH_PRECISION_DIGITS),
    )
  })
})
