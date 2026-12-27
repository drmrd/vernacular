import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import { snapped, towards } from './mixed-junction-test-support'
import { at, deriveDrawing, drawnRings, wallOf } from './partition-end-test-support'
import { inARow, onlyRoom, startingAt, stepWalls } from './room-at-a-wall-step-test-support'
import type { Room } from './rooms'
import { areaClearOf } from './wall-cover-test-support'
import { isPointFootprint } from './wall-footprint'

const AREA_TOLERANCE_MM2 = 10
/** The wall that closes a room lies on this line unless the room says otherwise. */
const FAR_SIDE_X_MM = 3000

/** The area of the room polygon that no footprint and no fill of the drawing covers. */
const freeFloorArea = (walls: readonly Wall[]): number =>
  areaClearOf(onlyRoom(walls).polygon, drawnRings(walls))

const DRAWN = [
  { drawn: 'from the junction', towardTheJunction: false },
  { drawn: 'toward the junction', towardTheJunction: true },
]

interface WallAtTheOrigin {
  readonly thickness: number
  /** In degrees; a wall that says nothing leaves the origin westward. */
  readonly heading?: number
  readonly length?: number
  readonly towardTheJunction?: boolean
}

function thickWall({ thickness, heading = 180, length, towardTheJunction }: WallAtTheOrigin): Wall {
  const ends: [Point, Point] = [at(0, 0), towards(heading, length)]
  if (towardTheJunction) ends.reverse()
  return wallOf(`thick-${heading}`, ends, thickness)
}

interface RoomAtTheOrigin {
  /** The headings of the two walls of the room that leave the origin. */
  readonly headings: readonly [number, number]
  readonly farSideX?: number
}

/** A room of 114 mm walls with a corner at the origin, closed on a far side. */
function roomAtTheOrigin({ headings, farSideX = FAR_SIDE_X_MM }: RoomAtTheOrigin): Wall[] {
  const [up, down] = [towards(headings[0]), towards(headings[1])]
  const upCorner = at(farSideX, up.y)
  const downCorner = at(farSideX, down.y)
  return [
    wallOf('up', [at(0, 0), up]),
    wallOf('top', [up, upCorner]),
    wallOf('far', [upCorner, downCorner]),
    wallOf('bottom', [downCorner, down]),
    wallOf('down', [down, at(0, 0)]),
  ]
}

type ThinWallsOnAThickOne = WallAtTheOrigin & RoomAtTheOrigin

/** A thick wall and two thin ones that leave the origin, the thin ones closed on a far side. */
const wallsOnAThickOne = (junction: ThinWallsOnAThickOne): Wall[] => [
  thickWall(junction),
  ...roomAtTheOrigin(junction),
]

describe.each(DRAWN)(
  'a room where two thin walls end on both faces of a thicker one drawn $drawn',
  ({ towardTheJunction }) => {
    it.each<ThinWallsOnAThickOne>([
      { thickness: 610, headings: [120, 240] },
      { thickness: 610, headings: [120, 210] },
      { thickness: 450, headings: [135, 225] },
    ])(
      'has the floor that the walls leave free, $thickness mm wall, others at $headings',
      (junction) => {
        const walls = wallsOnAThickOne({ ...junction, towardTheJunction })

        const { area } = onlyRoom(walls)

        expect(Math.abs(area - freeFloorArea(walls))).toBeLessThan(AREA_TOLERANCE_MM2)
      },
    )

    it('has a clear outline that goes along the end of the thick wall', () => {
      const walls = wallsOnAThickOne({ thickness: 610, headings: [120, 240], towardTheJunction })

      const { clearPolygon } = onlyRoom(walls)

      expect(inARow(clearPolygon, [at(0, 305), at(0, -305)])).toBe(true)
    })
  },
)

/** True when the ring goes through the points one after the other, in either direction. */
const runsThrough = (ring: readonly Point[], points: readonly Point[]): boolean =>
  points.slice(1).every((point, index) => inARow(ring, [points[index]!, point]))

describe.each(DRAWN)(
  'a room with a thick wall inside it, drawn $drawn',
  ({ towardTheJunction }) => {
    const walls = [
      thickWall({ thickness: 610, heading: 0, length: 1500, towardTheJunction }),
      ...roomAtTheOrigin({ headings: [60, 300], farSideX: 4000 }),
    ]

    it('has an outer outline that goes around the end of that wall at the corner', () => {
      const { outerPolygon } = onlyRoom(walls)

      const end = [at(110.3, 305), at(0, 305), at(0, -305), at(110.3, -305)]
      expect(runsThrough(outerPolygon, end)).toBe(true)
    })
  },
)

const outerSidesAtTheStep = (room: Room): Point[][] =>
  ['step-0', 'step-1'].map((wallId) => {
    const side = room.outlineWalls?.find((wall) => wall.wallId === wallId)?.outerSide
    return side ? [side.from, side.to] : []
  })

const outlinesLike = (room: Room, other: Room): Point[][] => [
  startingAt(room.clearPolygon, other.clearPolygon[0]!),
  startingAt(room.outerPolygon, other.outerPolygon[0]!),
]

describe.each([
  { into: 'into the room', end: at(2900, 100) },
  { into: 'out of the room', end: at(2900, -100) },
])('a room with a short wall at its step that draws nothing, pointing $into', ({ end }) => {
  const walls = [...stepWalls(), wallOf('stub', [at(3000, 0), end], 50)]
  const plain = onlyRoom(stepWalls())

  it('has the outlines of the room without that wall', () => {
    const room = onlyRoom(walls)
    const expected = [plain.clearPolygon, plain.outerPolygon].map((ring) => [...ring])
    const sides = outerSidesAtTheStep(plain)

    expect(deriveDrawing(walls).footprints.filter(isPointFootprint)).toHaveLength(1)
    expect(snapped(outlinesLike(room, plain), expected)).toEqual(expected)
    expect(snapped(outerSidesAtTheStep(room), sides)).toEqual(sides)
  })
})
