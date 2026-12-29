import { describe, expect, it } from 'vitest'

import { pointBetween } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import type { Wall } from '../model/types'
import { at, wallOf } from './partition-end-test-support'
import { deriveRooms } from './rooms'

const CLEAR_AREA_MM2 = 4_572_774
const OUTER_AREA_MM2 = 7_523_864.6
const AREA_TOLERANCE_MM2 = 10

/** A room of three walls. The 450 mm wall meets `side-0` at 36.9 degrees and `side-2` at 53.1. */
const CORNERS = [at(0, 0), at(4000, 0), at(0, 3000)]
const THICKNESSES_MM = [114, 450, 114]
const ROOM_WALLS = CORNERS.map((start, side) =>
  wallOf(`side-${side}`, [start, CORNERS[(side + 1) % CORNERS.length]!], THICKNESSES_MM[side]),
)

interface Overdraw {
  readonly side: number
  /** The shares of the side where the second wall starts and ends. */
  readonly span: readonly [number, number]
  /** The length of the piece that the second wall leaves at the 450 mm wall. */
  readonly pieceMm: number
}

/**
 * The room with a second wall drawn along one side. It splits that side, and the piece that is left
 * at the sharp corner is shorter than what the 450 mm wall takes from it, so it draws nothing.
 */
function wallsWith({ side, span: [from, to] }: Overdraw): Wall[] {
  const { start, end, thickness } = ROOM_WALLS[side]!
  const overdraw = wallOf(
    'overdraw',
    [pointBetween(start, end, from), pointBetween(start, end, to)],
    thickness,
  )
  return [...ROOM_WALLS, overdraw]
}

function expectTheWholeRoom(walls: readonly Wall[]): void {
  const rooms = deriveRooms(walls)

  expect(rooms).toHaveLength(1)
  const [room] = rooms
  expect(Math.abs(room!.area - CLEAR_AREA_MM2)).toBeLessThan(AREA_TOLERANCE_MM2)
  expect(Math.abs(Math.abs(polygonArea(room!.outerPolygon)) - OUTER_AREA_MM2)).toBeLessThan(
    AREA_TOLERANCE_MM2,
  )
}

describe('a room with a wall piece that is too short to draw at a sharp corner', () => {
  it('has its clear area and its outer area where no wall is drawn over', () => {
    expectTheWholeRoom(ROOM_WALLS)
  })

  it.each<Overdraw>([
    { side: 0, span: [0.5, 0.93], pieceMm: 280 },
    { side: 2, span: [0.07, 0.5], pieceMm: 210 },
  ])('keeps both areas where a piece of $pieceMm mm on side $side draws nothing', (overdraw) => {
    expectTheWholeRoom(wallsWith(overdraw))
  })
})
