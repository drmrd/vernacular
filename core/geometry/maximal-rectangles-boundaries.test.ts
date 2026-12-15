import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { maximalRectangles } from './maximal-rectangles'

const TOLERANCE_MM = 10
const JUST_UNDER_TOLERANCE_MM = 9.9
const JUST_OVER_TOLERANCE_MM = 10.5
const OVER_TOLERANCE_MM = 11
const WIDTH_MM = 10000

function pts(...coordinates: [number, number][]): Point[] {
  return coordinates.map(([x, y]) => ({ x, y }))
}

function box(low: [number, number], high: [number, number]): Point[] {
  return pts([low[0], low[1]], [high[0], low[1]], [high[0], high[1]], [low[0], high[1]])
}

function firstCorner(polygons: Point[][]): [number, number] {
  const corner = (polygons[0] as Point[])[0] as Point
  return [Math.round(corner.x) + 0, Math.round(corner.y) + 0]
}

describe('maximalRectangles boundaries', () => {
  it('keeps the first longest side as the frame when a later side is longer by no more than the tolerance', () => {
    const slightlyTaller = box([0, 0], [WIDTH_MM, WIDTH_MM + TOLERANCE_MM / 2])
    const exactlyTolerance = box([0, 0], [WIDTH_MM, WIDTH_MM + TOLERANCE_MM])

    expect(firstCorner(maximalRectangles([slightlyTaller], TOLERANCE_MM))).toEqual([0, 0])
    expect(firstCorner(maximalRectangles([exactlyTolerance], TOLERANCE_MM))).toEqual([0, 0])
  })

  it('takes a later side as the frame when it is longer than the first by more than the tolerance', () => {
    const taller = box([0, 0], [WIDTH_MM, WIDTH_MM + OVER_TOLERANCE_MM])

    expect(firstCorner(maximalRectangles([taller], TOLERANCE_MM))).toEqual([WIDTH_MM, 0])
  })

  it('counts a side whose offset is within the tolerance as square, in x and in y', () => {
    for (const offset of [JUST_UNDER_TOLERANCE_MM, TOLERANCE_MM]) {
      const leaningInX = pts([0, 0], [WIDTH_MM, 0], [WIDTH_MM + offset, 5000], [0, 5000])
      const leaningInY = pts([0, 0], [WIDTH_MM, 0], [WIDTH_MM, 5000], [0, 5000 + offset])

      expect(maximalRectangles([leaningInX], TOLERANCE_MM)).toHaveLength(1)
      expect(maximalRectangles([leaningInY], TOLERANCE_MM)).toHaveLength(1)
    }
  })

  it('gives no rectangles when a side leans by more than the tolerance, in x or in y', () => {
    const leaningInX = pts(
      [0, 0],
      [WIDTH_MM, 0],
      [WIDTH_MM + JUST_OVER_TOLERANCE_MM, 5000],
      [0, 5000],
    )
    const leaningInY = pts(
      [0, 0],
      [WIDTH_MM, 0],
      [WIDTH_MM, 5000],
      [0, 5000 + JUST_OVER_TOLERANCE_MM],
    )

    expect(maximalRectangles([leaningInX], TOLERANCE_MM)).toEqual([])
    expect(maximalRectangles([leaningInY], TOLERANCE_MM)).toEqual([])
  })

  it('merges coordinates up to the tolerance apart into one grid line and keeps farther ones apart', () => {
    const rooms = (gap: number): Point[][] => [
      box([0, 0], [6000, 4000]),
      box([6000 + gap, 0], [WIDTH_MM, 4000]),
    ]
    const heights = (gap: number): Point[][] => [
      box([0, 0], [6000, 4000]),
      box([5000, 0], [WIDTH_MM, 4000 + gap]),
    ]

    for (const gap of [JUST_UNDER_TOLERANCE_MM, TOLERANCE_MM]) {
      expect(maximalRectangles(rooms(gap), TOLERANCE_MM)).toHaveLength(1)
      expect(maximalRectangles(heights(gap), TOLERANCE_MM)).toHaveLength(1)
    }
    expect(maximalRectangles(rooms(OVER_TOLERANCE_MM), TOLERANCE_MM)).toHaveLength(2)
    expect(maximalRectangles(heights(OVER_TOLERANCE_MM), TOLERANCE_MM)).toHaveLength(2)
  })

  it('orders equal-area rectangles on one row by ascending x whatever the input order', () => {
    const rooms = [box([6000, 0], [10000, 4000]), box([0, 0], [4000, 4000])]

    const [first, second] = maximalRectangles(rooms, TOLERANCE_MM)

    expect(first).toEqual(box([0, 0], [4000, 4000]))
    expect(second).toEqual(box([6000, 0], [10000, 4000]))
  })
})
