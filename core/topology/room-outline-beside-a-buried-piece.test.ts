import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import { snapped } from './mixed-junction-test-support'
import { at, deriveDrawing, wallOf } from './partition-end-test-support'
import { spikesAndRepeats, startingAt } from './room-at-a-wall-step-test-support'
import { deriveRooms, type Room } from './rooms'
import { isPointFootprint } from './wall-footprint'

const ROOM_AREA_MM2 = 10_499_268
const AREA_TOLERANCE_MM2 = 10
/** `side-0` is the short piece that lies buried in the 610 mm walls beside it. */
const CORNERS = [at(0, 0), at(100, 0), at(4000, 0), at(4000, 3000), at(0, 3000)]
const WALL_IDS = CORNERS.map((_, side) => `side-${side}`)

interface Layout {
  readonly mirrored: boolean
  /** How many walls move from the front of the wall list to its end. */
  readonly shift: number
}

const LAYOUTS: Layout[] = [false, true].flatMap((mirrored) =>
  CORNERS.map((_, shift) => ({ mirrored, shift })),
)

const placed =
  ({ mirrored }: Layout) =>
  ({ x, y }: Point): Point => ({ x: mirrored ? -x : x, y })

function wallsBesideABuriedPiece(layout: Layout): Wall[] {
  const point = placed(layout)
  const walls = [
    ...CORNERS.map((start, side) =>
      wallOf(
        `side-${side}`,
        [point(start), point(CORNERS[(side + 1) % CORNERS.length]!)],
        side === CORNERS.length - 1 ? 610 : 114,
      ),
    ),
    wallOf('stem', [point(at(0, 0)), point(at(0, -3000))], 610),
  ]
  return [...walls.slice(layout.shift), ...walls.slice(0, layout.shift)]
}

/** The corners mirrored with the walls; a mirrored ring goes the other way around. */
function ringIn(layout: Layout, corners: readonly Point[]): Point[] {
  const ring = corners.map(placed(layout))
  return layout.mirrored ? ring.reverse() : ring
}

const roomBeside = (walls: readonly Wall[]): Room =>
  deriveRooms(walls).find((room) => room.wallIds.includes('side-2'))!

describe.each(LAYOUTS)(
  'a room side with a buried piece, mirrored $mirrored, wall list shifted by $shift',
  (layout) => {
    const walls = wallsBesideABuriedPiece(layout)

    it('has outlines that leave out the corner of the buried piece', () => {
      const room = roomBeside(walls)
      const clear = ringIn(layout, [at(305, 57), at(3943, 57), at(3943, 2943), at(305, 2943)])
      const outer = ringIn(layout, [at(-305, -57), at(4057, -57), at(4057, 3057), at(-305, 3057)])
      const actual = [
        startingAt(room.clearPolygon, clear[0]!),
        startingAt(room.outerPolygon, outer[0]!),
      ]

      expect(deriveDrawing(walls).footprints.filter(isPointFootprint)).toHaveLength(1)
      expect(snapped(actual, [clear, outer])).toEqual([clear, outer])
      expect(Math.abs(room.area - ROOM_AREA_MM2)).toBeLessThan(AREA_TOLERANCE_MM2)
    })

    it('names the whole outer side of each wall that draws one', () => {
      const room = roomBeside(walls)
      const sides = WALL_IDS.map((wallId) => {
        const side = room.outlineWalls?.find((wall) => wall.wallId === wallId)?.outerSide
        return side ? [side.from, side.to] : []
      })
      const whole = [
        [at(-305, -57), at(4057, -57)],
        [at(4057, -57), at(4057, 3057)],
        [at(4057, 3057), at(-305, 3057)],
        [at(-305, 3057), at(-305, -57)],
      ].map((side) => ringIn(layout, side))
      const expected = [[], ...whole]

      expect(snapped(sides, expected)).toEqual(expected)
    })
  },
)

/** Two rooms under a 610 mm wall, split by walls that two short buried pieces join to it. */
function wallsWithASideOfBuriedPieces(): Wall[] {
  const corners = [
    at(-4000, -3000),
    at(0, -3000),
    at(4000, -3000),
    at(4000, 0),
    at(0, 0),
    at(-4000, 0),
  ]
  const low = at(0, -200)
  const middle = at(0, -100)
  return [
    ...corners.map((start, side) =>
      wallOf(`side-${side}`, [start, corners[(side + 1) % corners.length]!], 610),
    ),
    wallOf('tip', [middle, at(0, 0)]),
    wallOf('tip-low', [low, middle]),
    wallOf('left', [low, at(-4000, -3000)], 610),
    wallOf('right', [low, at(4000, -3000)], 610),
  ]
}

describe('the rooms with a side that is made of buried pieces only', () => {
  it('have outlines with no spike and no repeated point', () => {
    const walls = wallsWithASideOfBuriedPieces()
    const rooms = deriveRooms(walls)

    expect(deriveDrawing(walls).footprints.filter(isPointFootprint)).toHaveLength(2)
    expect(rooms).toHaveLength(3)
    for (const room of rooms) {
      expect(spikesAndRepeats(room.clearPolygon)).toEqual([])
      expect(spikesAndRepeats(room.outerPolygon)).toEqual([])
    }
  })
})
