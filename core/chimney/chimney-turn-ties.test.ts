import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import {
  cantedRoomWalls,
  faceOrders,
  RECTANGLE_EAST_MM,
  RECTANGLE_NORTH_MM,
  WALL_THICKNESS_MM,
  floorOf,
} from './chimney-wall-test-support'
import { chimneyTurnStops } from './chimney-turn'

const SAME_STOP_RAD = 1e-4
const QUARTER_TURN = Math.PI / 2
const THIRTY_DEGREES = Math.PI / 6

const QUARTERS = [0, QUARTER_TURN, Math.PI, 3 * QUARTER_TURN]
const QUARTERS_FROM_EIGHTH = QUARTERS.map((stop) => stop + Math.PI / 4)
const TURNED_BY_THIRTY = QUARTERS.map((stop) => stop + THIRTY_DEGREES)

function expectStops(actual: readonly number[], expected: readonly number[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((stop, index) => {
    expect(Math.abs(actual[index]! - stop)).toBeLessThan(SAME_STOP_RAD)
  })
}

function wallFrom(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
}

/** The 8000 by 6000 mm rectangle with its north side raised at its west end by `skewMm`. */
function rectangleWithSkewedNorthSide(skewMm: number): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: RECTANGLE_EAST_MM, y: 0 },
    { x: RECTANGLE_EAST_MM, y: RECTANGLE_NORTH_MM },
    { x: 0, y: RECTANGLE_NORTH_MM + skewMm },
  ]
  return corners.map((corner, index) =>
    wallFrom(`skewed-${index}`, corner, corners[(index + 1) % corners.length]!),
  )
}

describe('chimneyTurnStops past an outer corner that is not square', () => {
  const cases = [
    {
      name: 'on the east face side of the corner (8150, 4050)',
      point: { x: 8150, y: 4050 },
      stops: QUARTERS,
    },
    {
      name: 'on the canted face side of the corner (8120, 4050)',
      point: { x: 8120, y: 4050 },
      stops: QUARTERS_FROM_EIGHTH,
    },
  ]

  it.each(
    cases.flatMap((cornerCase) =>
      faceOrders(cantedRoomWalls()).map((wallOrder) => ({ ...cornerCase, ...wallOrder })),
    ),
  )('follows the face the snap prefers for a point $name, walls $order', (tied) => {
    expectStops(chimneyTurnStops(floorOf(tied.ordered), tied.point), tied.stops)
  })
})

describe('chimneyTurnStops for two sides that are nearly parallel', () => {
  it('gives one stop for two sides a hair apart', () => {
    const hairApart = 0.4
    const walls = rectangleWithSkewedNorthSide(hairApart)

    const stops = chimneyTurnStops(floorOf(walls), { x: 4000, y: 3000 })

    expect(stops).toHaveLength(QUARTERS.length)
    stops.forEach((stop, index) => {
      expect(Math.abs(stop - QUARTERS[index]!)).toBeLessThan(SAME_STOP_RAD * 2)
    })
  })

  it('keeps two stops for two sides a clear angle apart', () => {
    const clearlyApart = 4
    const walls = rectangleWithSkewedNorthSide(clearlyApart)

    expect(chimneyTurnStops(floorOf(walls), { x: 4000, y: 3000 })).toHaveLength(2 * QUARTERS.length)
  })
})

describe('chimneyTurnStops for a point outside every room', () => {
  const alongTheFloor = wallFrom('along', { x: 0, y: 0 }, { x: 4000, y: 0 })
  const turnedWall = wallFrom(
    'turned',
    { x: 10000, y: 0 },
    {
      x: 10000 + 4000 * Math.cos(THIRTY_DEGREES),
      y: 4000 * Math.sin(THIRTY_DEGREES),
    },
  )

  it('takes the directions of the nearer of two walls that run in different directions', () => {
    const walls = [alongTheFloor, turnedWall]
    const besideTurned = {
      x: 10000 + 2000 * Math.cos(THIRTY_DEGREES) - 500 * Math.sin(THIRTY_DEGREES),
      y: 2000 * Math.sin(THIRTY_DEGREES) + 500 * Math.cos(THIRTY_DEGREES),
    }

    expectStops(chimneyTurnStops(floorOf(walls), { x: 2000, y: 500 }), QUARTERS)
    expectStops(chimneyTurnStops(floorOf(walls), besideTurned), TURNED_BY_THIRTY)
  })
})
