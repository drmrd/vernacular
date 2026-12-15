import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { maximalRectangles } from './maximal-rectangles'

const TOLERANCE_MM = 10
const RIGHT_ANGLE_QUARTER_TURNS = 4
const ROTATION_DEGREES = 30
const FULL_AREA_MM2 = 100_000_000
const WIDE_BAR_AREA_MM2 = 60_000_000
const TALL_BAR_AREA_MM2 = 40_000_000

function pts(...coordinates: [number, number][]): Point[] {
  return coordinates.map(([x, y]) => ({ x, y }))
}

function box(low: [number, number], high: [number, number]): Point[] {
  return pts([low[0], low[1]], [high[0], low[1]], [high[0], high[1]], [low[0], high[1]])
}

function signedArea(polygon: readonly Point[]): number {
  return (
    polygon.reduce((sum, point, index) => {
      const next = polygon[(index + 1) % polygon.length] as Point
      return sum + point.x * next.y - next.x * point.y
    }, 0) / 2
  )
}

function areas(rectangles: Point[][]): number[] {
  return rectangles.map((rectangle) => Math.round(signedArea(rectangle)))
}

function rotate(polygon: Point[], degrees: number): Point[] {
  const radians = (degrees * Math.PI) / (RIGHT_ANGLE_QUARTER_TURNS * 45)
  return polygon.map(({ x, y }) => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  }))
}

const L_SHAPE = pts([0, 0], [10000, 0], [10000, 6000], [4000, 6000], [4000, 10000], [0, 10000])

describe('maximalRectangles', () => {
  it('splits an L into its wide and tall rectangles, largest first and counterclockwise', () => {
    const rectangles = maximalRectangles([L_SHAPE], TOLERANCE_MM)

    expect(areas(rectangles)).toEqual([WIDE_BAR_AREA_MM2, TALL_BAR_AREA_MM2])
    expect(rectangles[0]).toEqual(box([0, 0], [10000, 6000]))
    expect(rectangles[1]).toEqual(box([0, 0], [4000, 10000]))
  })

  it('finds two rectangles in a T, three in a U, and two in a plus', () => {
    const tee = pts(
      [0, 0],
      [10000, 0],
      [10000, 4000],
      [7000, 4000],
      [7000, 10000],
      [3000, 10000],
      [3000, 4000],
      [0, 4000],
    )
    const cup = pts(
      [0, 0],
      [10000, 0],
      [10000, 10000],
      [7000, 10000],
      [7000, 3000],
      [3000, 3000],
      [3000, 10000],
      [0, 10000],
    )
    const plus = pts(
      [3000, 0],
      [7000, 0],
      [7000, 3000],
      [10000, 3000],
      [10000, 7000],
      [7000, 7000],
      [7000, 10000],
      [3000, 10000],
      [3000, 7000],
      [0, 7000],
      [0, 3000],
      [3000, 3000],
    )

    expect(maximalRectangles([tee], TOLERANCE_MM)).toHaveLength(2)
    expect(maximalRectangles([cup], TOLERANCE_MM)).toHaveLength(3)
    expect(maximalRectangles([plus], TOLERANCE_MM)).toHaveLength(2)
  })

  it('finds four bars in a ring of rooms around a courtyard', () => {
    const ring = [
      box([0, 0], [10000, 3000]),
      box([0, 7000], [10000, 10000]),
      box([0, 0], [3000, 10000]),
      box([7000, 0], [10000, 10000]),
    ]

    expect(maximalRectangles(ring, TOLERANCE_MM)).toHaveLength(4)
  })

  it('merges rooms that overlap by a wall thickness into the rectangle of their union', () => {
    const rooms = [box([0, 0], [5100, 4000]), box([4900, 0], [10000, 4000])]

    const rectangles = maximalRectangles(rooms, TOLERANCE_MM)

    expect(rectangles).toEqual([box([0, 0], [10000, 4000])])
  })

  it('counts coordinates within the tolerance of each other as one', () => {
    const rooms = [box([0, 0], [6000, 4000]), box([5000, 0], [10000, 4003])]

    expect(maximalRectangles(rooms, TOLERANCE_MM)).toHaveLength(1)
  })

  it('gives the same two rectangles, rotated, for a rotated L', () => {
    const rectangles = maximalRectangles([rotate(L_SHAPE, ROTATION_DEGREES)], TOLERANCE_MM)

    expect(areas(rectangles)).toEqual([WIDE_BAR_AREA_MM2, TALL_BAR_AREA_MM2])
    const expected = rotate(box([0, 0], [10000, 6000]), ROTATION_DEGREES)
    const corners = rectangles[0] as Point[]
    for (const corner of expected) {
      const nearest = Math.min(...corners.map((c) => Math.hypot(c.x - corner.x, c.y - corner.y)))
      expect(nearest).toBeLessThan(1)
    }
  })

  it('gives a single rectangle back as itself', () => {
    const rectangles = maximalRectangles([box([0, 0], [10000, 10000])], TOLERANCE_MM)

    expect(areas(rectangles)).toEqual([FULL_AREA_MM2])
  })

  it('gives no rectangles for a slanted side or for no polygon', () => {
    const slanted = pts([0, 0], [10000, 0], [10000, 5000], [0, 8000])

    expect(maximalRectangles([slanted], TOLERANCE_MM)).toEqual([])
    expect(maximalRectangles([], TOLERANCE_MM)).toEqual([])
  })

  it('orders rectangles of equal area by their lowest corner, y then x', () => {
    const tee = pts(
      [0, 0],
      [10000, 0],
      [10000, 4000],
      [7000, 4000],
      [7000, 10000],
      [3000, 10000],
      [3000, 4000],
      [0, 4000],
    )

    const [first, second] = maximalRectangles([tee], TOLERANCE_MM)

    expect(first).toEqual(box([0, 0], [10000, 4000]))
    expect(second).toEqual(box([3000, 0], [7000, 10000]))
  })
})
