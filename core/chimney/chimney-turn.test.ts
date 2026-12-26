import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import {
  cantedRoomWalls,
  closedRectangleWalls,
  WALL_THICKNESS_MM,
  floorOf,
} from './chimney-wall-test-support'
import { chimneyTurnStops, nextTurnStop } from './chimney-turn'

const TOLERANCE_RAD = 1e-9
const NOISE_RAD = 1e-9
const FULL_TURN = 2 * Math.PI
const QUARTER_TURN = Math.PI / 2
const EIGHTH_TURN = Math.PI / 4
const THIRTY_DEGREES = Math.PI / 6
const ORIGIN: Point = { x: 0, y: 0 }
const MIDDLE_OF_RECTANGLE: Point = { x: 4000, y: 3000 }

const QUARTERS = [0, QUARTER_TURN, Math.PI, 3 * QUARTER_TURN]
const EIGHTHS = Array.from({ length: 8 }, (_, index) => index * EIGHTH_TURN)
const TURNED_BY_THIRTY = [
  THIRTY_DEGREES,
  THIRTY_DEGREES + QUARTER_TURN,
  THIRTY_DEGREES + Math.PI,
  THIRTY_DEGREES + 3 * QUARTER_TURN,
]

const AROUND_INNER_RING = [...QUARTERS, ...TURNED_BY_THIRTY].sort((a, b) => a - b)

function expectStops(actual: readonly number[], expected: readonly number[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((stop, index) => {
    expect(Math.abs(actual[index]! - stop)).toBeLessThan(TOLERANCE_RAD)
  })
}

function expectStop(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(TOLERANCE_RAD)
}

/** A closed ring of four walls around `center`, each side `side` long, turned by `turn` about it. */
function ringOfWalls(prefix: string, center: Point, shape: { side: number; turn: number }): Wall[] {
  const half = shape.side / 2
  const corners = [
    { x: center.x - half, y: center.y - half },
    { x: center.x + half, y: center.y - half },
    { x: center.x + half, y: center.y + half },
    { x: center.x - half, y: center.y + half },
  ].map((corner) => rotatePoint(corner, center, shape.turn))
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

describe('chimneyTurnStops', () => {
  it('lists the four quarter turns, ascending, in a room square to the axes', () => {
    expectStops(chimneyTurnStops(floorOf(closedRectangleWalls()), MIDDLE_OF_RECTANGLE), QUARTERS)
  })

  it('lists the eight multiples of a 45-degree turn in a room with a canted side', () => {
    expectStops(chimneyTurnStops(floorOf(cantedRoomWalls()), MIDDLE_OF_RECTANGLE), EIGHTHS)
  })

  it('starts from the smallest stop and ascends in a room turned by 30 degrees', () => {
    const walls = closedRectangleWalls(THIRTY_DEGREES)
    const inside = rotatePoint(MIDDLE_OF_RECTANGLE, ORIGIN, THIRTY_DEGREES)

    expectStops(chimneyTurnStops(floorOf(walls), inside), TURNED_BY_THIRTY)
  })

  it('follows the nearest face for a point outside every room', () => {
    const southOfRectangle = { x: 4000, y: -500 }

    expectStops(chimneyTurnStops(floorOf(closedRectangleWalls()), southOfRectangle), QUARTERS)
  })

  it('follows the direction of a lone wall for a point beside it', () => {
    const length = 4000
    const end = rotatePoint({ x: length, y: 0 }, ORIGIN, THIRTY_DEGREES)
    const wall = createWall(ORIGIN, end, { id: 'lone', thickness: WALL_THICKNESS_MM })
    const beside = rotatePoint({ x: length / 2, y: 500 }, ORIGIN, THIRTY_DEGREES)

    expectStops(chimneyTurnStops(floorOf([wall]), beside), TURNED_BY_THIRTY)
  })

  it('lists the four quarter turns from zero when the floor has no walls', () => {
    expectStops(chimneyTurnStops(floorOf([]), MIDDLE_OF_RECTANGLE), QUARTERS)
  })

  it('takes the stops of the inner room for a point inside a hole of the outer room', () => {
    const walls = [
      ...closedRectangleWalls(),
      ...ringOfWalls('inner', MIDDLE_OF_RECTANGLE, { side: 2000, turn: THIRTY_DEGREES }),
    ]

    expectStops(chimneyTurnStops(floorOf(walls), MIDDLE_OF_RECTANGLE), TURNED_BY_THIRTY)
  })

  it('adds the directions of an inner ring to the stops of the room around it', () => {
    const walls = [
      ...closedRectangleWalls(),
      ...ringOfWalls('inner', MIDDLE_OF_RECTANGLE, { side: 2000, turn: THIRTY_DEGREES }),
    ]

    expectStops(chimneyTurnStops(floorOf(walls), { x: 1000, y: 1000 }), AROUND_INNER_RING)
  })
})

describe('nextTurnStop', () => {
  describe('counterclockwise', () => {
    it('goes to the next stop above the rotation', () => {
      expectStop(nextTurnStop(0, QUARTERS, 1), QUARTER_TURN)
      expectStop(nextTurnStop(QUARTER_TURN, QUARTERS, 1), Math.PI)
    })

    it('goes to the next stop from an angle between two stops', () => {
      expectStop(nextTurnStop(0.1, QUARTERS, 1), QUARTER_TURN)
      expectStop(nextTurnStop(Math.PI + 0.5, QUARTERS, 1), 3 * QUARTER_TURN)
    })

    it('wraps from the last stop to the first', () => {
      expectStop(nextTurnStop(3 * QUARTER_TURN, QUARTERS, 1), 0)
      expectStop(nextTurnStop(3 * QUARTER_TURN + 0.1, QUARTERS, 1), 0)
    })

    it('counts a rotation within float noise of a stop as on it, above or below', () => {
      expectStop(nextTurnStop(QUARTER_TURN + NOISE_RAD, QUARTERS, 1), Math.PI)
      expectStop(nextTurnStop(QUARTER_TURN - NOISE_RAD, QUARTERS, 1), Math.PI)
      expectStop(nextTurnStop(FULL_TURN - NOISE_RAD, QUARTERS, 1), QUARTER_TURN)
      expectStop(nextTurnStop(-NOISE_RAD, QUARTERS, 1), QUARTER_TURN)
    })

    it('reduces a negative rotation into one turn first', () => {
      expectStop(nextTurnStop(-QUARTER_TURN, QUARTERS, 1), 0)
      expectStop(nextTurnStop(-EIGHTH_TURN, QUARTERS, 1), 0)
    })

    it('reduces a rotation past a full turn first', () => {
      expectStop(nextTurnStop(FULL_TURN + QUARTER_TURN, QUARTERS, 1), Math.PI)
      expectStop(nextTurnStop(5 * Math.PI, QUARTERS, 1), 3 * QUARTER_TURN)
    })

    it('steps through the stops of a room turned by 30 degrees', () => {
      expectStop(nextTurnStop(0, TURNED_BY_THIRTY, 1), THIRTY_DEGREES)
      expectStop(nextTurnStop(THIRTY_DEGREES, TURNED_BY_THIRTY, 1), THIRTY_DEGREES + QUARTER_TURN)
      expectStop(
        nextTurnStop(THIRTY_DEGREES + 3 * QUARTER_TURN, TURNED_BY_THIRTY, 1),
        THIRTY_DEGREES,
      )
    })
  })

  describe('clockwise', () => {
    it('goes to the next stop below the rotation, wrapping from the first to the last', () => {
      expectStop(nextTurnStop(0, QUARTERS, -1), 3 * QUARTER_TURN)
      expectStop(nextTurnStop(QUARTER_TURN, QUARTERS, -1), 0)
    })

    it('goes to the next stop from an angle between two stops', () => {
      expectStop(nextTurnStop(0.1, QUARTERS, -1), 0)
      expectStop(nextTurnStop(Math.PI + 0.5, QUARTERS, -1), Math.PI)
    })

    it('counts a rotation within float noise of a stop as on it, above or below', () => {
      expectStop(nextTurnStop(QUARTER_TURN + NOISE_RAD, QUARTERS, -1), 0)
      expectStop(nextTurnStop(QUARTER_TURN - NOISE_RAD, QUARTERS, -1), 0)
      expectStop(nextTurnStop(NOISE_RAD, QUARTERS, -1), 3 * QUARTER_TURN)
      expectStop(nextTurnStop(FULL_TURN - NOISE_RAD, QUARTERS, -1), 3 * QUARTER_TURN)
    })

    it('reduces a negative rotation into one turn first', () => {
      expectStop(nextTurnStop(-QUARTER_TURN, QUARTERS, -1), Math.PI)
      expectStop(nextTurnStop(-EIGHTH_TURN, QUARTERS, -1), 3 * QUARTER_TURN)
    })

    it('reduces a rotation past a full turn first', () => {
      expectStop(nextTurnStop(FULL_TURN + QUARTER_TURN, QUARTERS, -1), 0)
      expectStop(nextTurnStop(5 * Math.PI, QUARTERS, -1), QUARTER_TURN)
    })

    it('steps through the eight stops of a room with a canted side', () => {
      expectStop(nextTurnStop(0, EIGHTHS, -1), 7 * EIGHTH_TURN)
      expectStop(nextTurnStop(EIGHTH_TURN, EIGHTHS, -1), 0)
    })
  })

  it('returns to the starting stop after as many steps as there are stops, in either direction', () => {
    for (const direction of [1, -1] as const) {
      let rotation = QUARTER_TURN
      for (let step = 0; step < QUARTERS.length; step += 1) {
        rotation = nextTurnStop(rotation, QUARTERS, direction)
      }

      expectStop(rotation, QUARTER_TURN)
    }
  })
})

describe('nextTurnStop from an angle committed with two decimals of a degree', () => {
  const centiDegrees = (radians: number): number =>
    (Math.round(((radians * 180) / Math.PI) * 100) / 100) * (Math.PI / 180)
  const stopsTurnedBy = (degrees: number): number[] =>
    [0, 1, 2, 3].map((quarter) => (degrees * Math.PI) / 180 + quarter * QUARTER_TURN)

  it.each([
    { name: 'rounded down', degrees: 33.690067526 },
    { name: 'rounded up', degrees: 20.006 },
  ])('goes to the next stop, not to the same angle again, when $name', ({ degrees }) => {
    const stops = stopsTurnedBy(degrees)

    stops.forEach((stop, index) => {
      const committed = centiDegrees(stop)

      expectStop(nextTurnStop(committed, stops, 1), stops[(index + 1) % stops.length]!)
      expectStop(nextTurnStop(committed, stops, -1), stops[(index + 3) % stops.length]!)
    })
  })
})
