import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { rightAngleRegionOutline } from './right-angle-region'
import { OUTLINE_TOLERANCE_MM } from './tolerance'

const HALF_TURN_DEGREES = 180
const TURN_DEGREES = 30
const CANTED_DEGREES = 20
const PRECISION_MM = 0.001
const WITHIN_TOLERANCE_MM = OUTLINE_TOLERANCE_MM
const UNDER_TOLERANCE_MM = 0.4

function points(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

/** The corners of the axis-aligned rectangle, counterclockwise from its south-west corner. */
function box([west, east]: readonly [number, number], south: number, north: number): Point[] {
  return points([west, south], [east, south], [east, north], [west, north])
}

function reversed(corners: readonly Point[]): Point[] {
  return [...corners].reverse()
}

function turned(corners: readonly Point[], degrees = TURN_DEGREES): Point[] {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  return corners.map(({ x, y }) => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  }))
}

function areaOf(corners: readonly Point[]): number {
  return (
    corners.reduce((sum, corner, index) => {
      const next = corners[(index + 1) % corners.length] as Point
      return sum + (corner.x * next.y - next.x * corner.y)
    }, 0) / 2
  )
}

function near(a: Point, b: Point, within: number): boolean {
  return Math.abs(a.x - b.x) <= within && Math.abs(a.y - b.y) <= within
}

/**
 * Asserts the region is one outline with exactly these corners, counterclockwise, from any start
 * corner. A corner may be off by `within`, as when a cut face a hair off another face is merged.
 */
function expectOutline(
  region: ReturnType<typeof rightAngleRegionOutline>,
  expected: readonly Point[],
  within = PRECISION_MM,
): void {
  expect(region).toHaveProperty('outline')
  const outline = (region as { outline: Point[] }).outline
  expect(outline).toHaveLength(expected.length)
  expect(areaOf(outline)).toBeGreaterThan(0)
  const first = outline.findIndex((corner) => near(corner, expected[0] as Point, within))
  expect(first).toBeGreaterThanOrEqual(0)
  const fromFirst = [...outline.slice(first), ...outline.slice(0, first)]
  fromFirst.forEach((corner, index) => {
    expect(near(corner, expected[index] as Point, within), `corner ${index}`).toBe(true)
  })
}

function outlineOf(
  include: readonly (readonly Point[])[],
  exclude: readonly (readonly Point[])[] = [],
) {
  return rightAngleRegionOutline(include, exclude, OUTLINE_TOLERANCE_MM)
}

/** The invented house of the examples: from the origin to (10000, 6000). */
const HOUSE = box([0, 10000], 0, 6000)

/** Rectangle (-2000, -2000) to (10000, 4000) less the house: 2000 of porch along south and west. */
const L_CORNERS = points(
  [-2000, -2000],
  [10000, -2000],
  [10000, 0],
  [0, 0],
  [0, 4000],
  [-2000, 4000],
)

/** Rectangle (-3000, -2000) to (12000, 4000) less the house: a west arm 3000 deep, others 2000. */
const U_CORNERS = points(
  [-3000, -2000],
  [12000, -2000],
  [12000, 4000],
  [10000, 4000],
  [10000, 0],
  [0, 0],
  [0, 4000],
  [-3000, 4000],
)

describe('rightAngleRegionOutline of one rectangle with nothing to cut', () => {
  it.each([
    ['counterclockwise', box([0, 4000], 0, 2000)],
    ['clockwise', reversed(box([0, 4000], 0, 2000))],
  ])('gives its four corners, counterclockwise, from a rectangle drawn %s', (_winding, drawn) => {
    expectOutline(outlineOf([drawn]), box([0, 4000], 0, 2000))
  })

  it('gives the four corners of a rectangle that a distant cut does not touch', () => {
    expectOutline(
      outlineOf([box([0, 4000], 0, 2000)], [box([9000, 12000], 9000, 12000)]),
      box([0, 4000], 0, 2000),
    )
  })
})

describe('rightAngleRegionOutline of a rectangle less the house', () => {
  const drawn = box([-2000, 10000], -2000, 4000)

  it.each([
    ['counterclockwise', 'counterclockwise', drawn, HOUSE],
    ['clockwise', 'counterclockwise', reversed(drawn), HOUSE],
    ['counterclockwise', 'clockwise', drawn, reversed(HOUSE)],
    ['clockwise', 'clockwise', reversed(drawn), reversed(HOUSE)],
  ] as const)(
    'gives the six corners of an L, counterclockwise, for a %s rectangle and a %s house',
    (...[, , rectangle, house]) => {
      expectOutline(outlineOf([rectangle], [house]), L_CORNERS)
    },
  )

  it('gives the eight corners of a U with a west arm 3000 deep when the rectangle reaches 3000 past the west wall', () => {
    expectOutline(outlineOf([box([-3000, 12000], -2000, 4000)], [HOUSE]), U_CORNERS)
  })

  it('gives the L of the house turned 30 degrees, from the rectangle turned with it', () => {
    const region = outlineOf([turned(box([-2000, 10000], -2000, 4000))], [turned(HOUSE)])

    expectOutline(region, turned(L_CORNERS))
  })

  it('gives the L from a rectangle across a corner of a house whose far side is canted', () => {
    const house = points([0, 0], [8000, 0], [8000, 6000], [3000, 6000], [0, 9000])

    const region = outlineOf([box([-2000, 6000], -2000, 4000)], [house])

    expectOutline(
      region,
      points([-2000, -2000], [6000, -2000], [6000, 0], [0, 0], [0, 4000], [-2000, 4000]),
    )
  })
})

describe('rightAngleRegionOutline of rectangles joined together', () => {
  const overlapping = [box([0, 6000], 0, 2000), box([4000, 8000], 0, 5000)]
  const overlappingCorners = points(
    [0, 0],
    [8000, 0],
    [8000, 5000],
    [4000, 5000],
    [4000, 2000],
    [0, 2000],
  )
  const sharingPartOfASide = [box([0, 6000], 0, 2000), box([4000, 8000], 2000, 5000)]
  const sharingPartOfASideCorners = points(
    [0, 0],
    [6000, 0],
    [6000, 2000],
    [8000, 2000],
    [8000, 5000],
    [4000, 5000],
    [4000, 2000],
    [0, 2000],
  )

  it.each([
    ['in one order', overlapping],
    ['in the other order', [...overlapping].reverse()],
  ])('gives one outline for two rectangles that overlap, %s', (_order, rectangles) => {
    expectOutline(outlineOf(rectangles), overlappingCorners)
  })

  it.each([
    ['in one order', sharingPartOfASide],
    ['in the other order', [...sharingPartOfASide].reverse()],
  ])('gives one outline for two rectangles that share part of a side, %s', (_order, rectangles) => {
    expectOutline(outlineOf(rectangles), sharingPartOfASideCorners)
  })

  it('has no corner on a straight line where two rectangles share a whole side', () => {
    expectOutline(
      outlineOf([box([0, 3000], 0, 2000), box([3000, 6000], 0, 2000)]),
      box([0, 6000], 0, 2000),
    )
  })

  it('gives one outline for two rectangles that overlap, less the house', () => {
    const region = outlineOf([box([-2000, 10000], -2000, 0), box([-2000, 0], -2000, 6000)], [HOUSE])

    expectOutline(
      region,
      points([-2000, -2000], [10000, -2000], [10000, 0], [0, 0], [0, 6000], [-2000, 6000]),
    )
  })

  it('gives the outline of two rectangles that overlap, turned 30 degrees', () => {
    expectOutline(
      outlineOf(overlapping.map((corners) => turned(corners))),
      turned(overlappingCorners),
    )
  })

  it.each([
    ['touch at one corner only', [box([0, 2000], 0, 2000), box([2000, 4000], 2000, 4000)]],
    ['do not touch', [box([0, 2000], 0, 2000), box([3000, 5000], 0, 2000)]],
  ])('names several pieces for two rectangles that %s', (_how, rectangles) => {
    expect(outlineOf(rectangles)).toEqual({ fault: 'several-pieces' })
  })
})

describe('rightAngleRegionOutline when the house leaves no outline', () => {
  it('names a rectangle wholly inside the house empty', () => {
    expect(outlineOf([box([2000, 4000], 2000, 4000)], [HOUSE])).toEqual({ fault: 'empty' })
  })

  it('names a rectangle that the house covers exactly empty', () => {
    expect(outlineOf([HOUSE], [HOUSE])).toEqual({ fault: 'empty' })
  })

  it('names no rectangle at all empty', () => {
    expect(outlineOf([], [HOUSE])).toEqual({ fault: 'empty' })
  })

  it('names a rectangle that the house cuts in two several pieces', () => {
    const across = box([-2000, 12000], 1000, 3000)
    const narrowHouse = box([3000, 5000], -1000, 5000)

    expect(outlineOf([across], [narrowHouse])).toEqual({ fault: 'several-pieces' })
  })

  it('names a rectangle around the house a ring', () => {
    expect(outlineOf([box([-2000, 12000], -2000, 8000)], [HOUSE])).toEqual({ fault: 'ring' })
  })

  it('names a rectangle with a cut at its middle that touches no side a ring', () => {
    expect(outlineOf([box([0, 6000], 0, 6000)], [box([2000, 4000], 2000, 4000)])).toEqual({
      fault: 'ring',
    })
  })
})

describe('rightAngleRegionOutline when a cut is not square to the rectangle', () => {
  // A house whose west wall stands 20 degrees off the rectangle's sides and crosses the rectangle.
  function houseWithCantedWestWall(): Point[] {
    const lean = Math.tan((CANTED_DEGREES * Math.PI) / HALF_TURN_DEGREES)
    return points([3000, -2000], [9000, -2000], [9000, 6000], [3000 - 8000 * lean, 6000])
  }

  it('names a cut with a side 20 degrees off the rectangle not square', () => {
    expect(outlineOf([box([0, 6000], 0, 4000)], [houseWithCantedWestWall()])).toEqual({
      fault: 'not-square',
    })
  })

  it('names the same cut not square when the rectangle and the cut are turned 30 degrees', () => {
    const region = outlineOf([turned(box([0, 6000], 0, 4000))], [turned(houseWithCantedWestWall())])

    expect(region).toEqual({ fault: 'not-square' })
  })
})

describe('rightAngleRegionOutline and the tolerance', () => {
  it('leaves no strip thinner than the tolerance beside a cut', () => {
    const cut = box([-1000, 7000], UNDER_TOLERANCE_MM, 3000)

    expect(outlineOf([box([0, 6000], 0, 2000)], [cut])).toEqual({ fault: 'empty' })
  })

  it('gives the L with its corners within the tolerance when the house stands a hair off the grid', () => {
    const house = box([UNDER_TOLERANCE_MM, 10000], UNDER_TOLERANCE_MM, 6000)

    expectOutline(
      outlineOf([box([-2000, 10000], -2000, 4000)], [house]),
      L_CORNERS,
      WITHIN_TOLERANCE_MM,
    )
  })

  it.each([
    ['touch', 5000],
    ['leave a gap thinner than the tolerance', 5000 + UNDER_TOLERANCE_MM],
  ])('leaves no sliver between two rooms side by side that %s', (_how, secondWest) => {
    const rooms = [box([0, 5000], 0, 6000), box([secondWest, 10000], 0, 6000)]

    expectOutline(
      outlineOf([box([-2000, 10000], -2000, 4000)], rooms),
      L_CORNERS,
      WITHIN_TOLERANCE_MM,
    )
  })
})
