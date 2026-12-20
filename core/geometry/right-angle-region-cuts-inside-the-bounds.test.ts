import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { rightAngleRegionOutline } from './right-angle-region'
import { OUTLINE_TOLERANCE_MM } from './tolerance'

function points(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

function box([west, east]: readonly [number, number], south: number, north: number): Point[] {
  return points([west, south], [east, south], [east, north], [west, north])
}

function outlineOf(include: readonly (readonly Point[])[], exclude: readonly (readonly Point[])[]) {
  return rightAngleRegionOutline(include, exclude, OUTLINE_TOLERANCE_MM)
}

/** Asserts the region is one outline with exactly these corners, counterclockwise, from any start. */
function expectCorners(region: ReturnType<typeof outlineOf>, expected: readonly Point[]): void {
  expect(region).toHaveProperty('outline')
  const outline = (region as { outline: Point[] }).outline
  expect(outline).toHaveLength(expected.length)
  const first = outline.findIndex(
    ({ x, y }) => x === (expected[0] as Point).x && y === (expected[0] as Point).y,
  )
  expect(first).toBeGreaterThanOrEqual(0)
  expect([...outline.slice(first), ...outline.slice(0, first)]).toEqual(expected)
}

describe('rightAngleRegionOutline when the house has a diagonal wall between two rooms', () => {
  // A square house from the origin to (6000, 6000), split by a diagonal wall into two triangles
  // that share the diagonal. The diagonal is slanted, but it is not a side of the house.
  const lowerRoom = points([0, 0], [6000, 0], [6000, 6000])
  const upperRoom = points([0, 0], [6000, 6000], [0, 6000])

  it.each([
    ['one order', [lowerRoom, upperRoom]],
    ['the other order', [upperRoom, lowerRoom]],
  ])(
    'cuts the house out of a rectangle across its corner, with the rooms in %s',
    (_order, rooms) => {
      const region = outlineOf([box([-2000, 6000], -2000, 4000)], rooms)

      expectCorners(
        region,
        points([-2000, -2000], [6000, -2000], [6000, 0], [0, 0], [0, 4000], [-2000, 4000]),
      )
    },
  )

  it('reports a diagonal side of the house that no other room shares as not square', () => {
    const region = outlineOf([box([-2000, 6000], -2000, 4000)], [lowerRoom])

    expect(region).toEqual({ fault: 'not-square' })
  })
})

describe('rightAngleRegionOutline when a canted wall of the house stands in the notch of an L', () => {
  // The L is a bar x in [0, 8000], y in [0, 2000] and a leg x in [0, 2000], y in [2000, 6000].
  const bar = box([0, 8000], 0, 2000)
  const leg = box([0, 2000], 2000, 6000)
  // The house meets the bar in the square x in [4000, 8000], y in [1000, 2000]. Its west wall then
  // leaves the L at (4000, 2000) and runs canted, across the notch, to (7000, 6000).
  const house = points([4000, 1000], [10000, 1000], [10000, 6000], [7000, 6000], [4000, 2000])

  it('cuts the house out of the L, as no canted side of it touches the L', () => {
    const region = outlineOf([bar, leg], [house])

    expectCorners(
      region,
      points(
        [0, 0],
        [8000, 0],
        [8000, 1000],
        [4000, 1000],
        [4000, 2000],
        [2000, 2000],
        [2000, 6000],
        [0, 6000],
      ),
    )
  })
})
