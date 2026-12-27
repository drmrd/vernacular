import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import { snapped, towards } from './mixed-junction-test-support'
import { at, deriveDrawing, drawnRings, wallOf } from './partition-end-test-support'
import {
  inARow,
  onlyRoom,
  spikesAndRepeats,
  startingAt,
  stepWalls,
} from './room-at-a-wall-step-test-support'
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
  /** The thickness of the second of those two walls, if it is not 114 mm. */
  readonly downThickness?: number
}

/** A room of 114 mm walls with a corner at the origin, closed on a far side. */
function roomAtTheOrigin(room: RoomAtTheOrigin): Wall[] {
  const { headings, farSideX = FAR_SIDE_X_MM, downThickness } = room
  const [up, down] = [towards(headings[0]), towards(headings[1])]
  const upCorner = at(farSideX, up.y)
  const downCorner = at(farSideX, down.y)
  return [
    wallOf('up', [at(0, 0), up]),
    wallOf('top', [up, upCorner]),
    wallOf('far', [upCorner, downCorner]),
    wallOf('bottom', [downCorner, down]),
    wallOf('down', [down, at(0, 0)], downThickness),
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

interface OpenCorner {
  readonly corner: string
  readonly thickWalls: readonly WallAtTheOrigin[]
  readonly room: RoomAtTheOrigin
  /** The points that the clear outline runs through at the corner. */
  readonly faces: readonly Point[]
}

/** Two thick walls that make a house corner, with two thin walls of a room that go on from them. */
const houseCorner = (west: number, south: number, faces: readonly Point[]): OpenCorner => ({
  corner: `past a ${west} and ${south} mm corner`,
  thickWalls: [{ thickness: west }, { thickness: south, heading: 270 }],
  room: { headings: [90, 0], farSideX: 4000 },
  faces,
})

/** A room beside a 300 mm wall that runs straight through the junction in two pieces. */
const besideASplitWall = (headings: [number, number], faces: readonly Point[]): OpenCorner => ({
  corner: `at ${headings.join(' and ')} beside a 300 mm wall split at 165 and 345`,
  thickWalls: [
    { thickness: 300, heading: 165 },
    { thickness: 300, heading: 345 },
  ],
  room: { headings, farSideX: 4000, downThickness: 200 },
  faces,
})

/** A room with one wall on a face of a thick wall and one that leaves its square end. */
const atASquareEnd = (
  thick: WallAtTheOrigin,
  headings: [number, number],
  faces: readonly Point[],
): OpenCorner => ({
  corner: `at ${headings.join(' and ')} on the end of a ${thick.thickness} mm wall headed ${thick.heading ?? 180}`,
  thickWalls: [thick],
  room: { headings, farSideX: 4000 },
  faces,
})

describe.each<OpenCorner>([
  houseCorner(610, 610, [at(57, 305), at(305, 305), at(305, 57)]),
  houseCorner(300, 300, [at(57, 150), at(150, 150), at(150, 57)]),
  houseCorner(610, 300, [at(57, 305), at(150, 305), at(150, 57)]),
  {
    corner: 'at 105 and 195 on one face of 300 mm',
    thickWalls: [{ thickness: 300 }],
    room: { headings: [105, 195] },
    faces: [at(99.2, -150), at(-339.6, -150)],
  },
  {
    corner: 'at 145 and 235 on one face of 450 mm',
    thickWalls: [{ thickness: 450 }],
    room: { headings: [145, 235], downThickness: 300 },
    faces: [at(-222, 225), at(340.7, 225)],
  },
  {
    corner: 'at 200 and 240, short of the end of a 300 mm wall',
    thickWalls: [{ thickness: 300 }],
    room: { headings: [200, 240], farSideX: -4000 },
    faces: [at(-245.5, -150), at(-152.4, -150)],
  },
  besideASplitWall([120, 0], [at(-28.2, 162.8), at(206.4, 100)]),
  besideASplitWall([150, 0], [at(-289.2, 232.8), at(206.4, 100)]),
  atASquareEnd({ thickness: 610 }, [135, 0], [at(-224.4, 305), at(0, 305), at(0, 57)]),
  atASquareEnd({ thickness: 610 }, [120, 0], [at(-110.3, 305), at(0, 305), at(0, 57)]),
  atASquareEnd({ thickness: 450 }, [150, 0], [at(-275.7, 225), at(0, 225), at(0, 57)]),
  atASquareEnd({ thickness: 610, heading: 90 }, [45, -90], [at(305, 224.4), at(305, 0), at(57, 0)]),
  atASquareEnd({ thickness: 610 }, [0, 225], [at(-224.4, -305), at(0, -305), at(0, -57)]),
  atASquareEnd(
    { thickness: 610, heading: 30 },
    [0, 225],
    [at(511.3, -57), at(152.5, -264.1), at(29.5, -51.1)],
  ),
])('a room $corner', ({ thickWalls, room, faces }) => {
  const walls = [...thickWalls.map(thickWall), ...roomAtTheOrigin(room)]

  it('has the floor that the walls leave free', () => {
    const { area } = onlyRoom(walls)

    expect(Math.abs(area - freeFloorArea(walls))).toBeLessThan(AREA_TOLERANCE_MM2)
  })

  it('has a clear outline that follows the faces of the thick walls', () => {
    const { clearPolygon } = onlyRoom(walls)

    expect(runsThrough(clearPolygon, faces)).toBe(true)
  })

  it('has a clear outline without a spike or a repeated point', () => {
    const { clearPolygon } = onlyRoom(walls)

    expect(spikesAndRepeats(clearPolygon)).toEqual([])
  })
})

interface AcrossFromAPartition {
  readonly thickness: number
  /** The heading of a 114 mm partition on the other side of the thick wall from the room. */
  readonly partition: number
  readonly headings: readonly [number, number]
  readonly faces: readonly Point[]
}

// The floor that the walls leave free is no measure for a partition at 270 or 300: the drawing
// has a sliver open beside the slanted end that such a partition gives the thick wall.
describe.each<AcrossFromAPartition>([
  {
    thickness: 610,
    partition: 270,
    headings: [135, 0],
    faces: [at(-224.4, 305), at(0, 305), at(0, 57)],
  },
  {
    thickness: 610,
    partition: 300,
    headings: [135, 0],
    faces: [at(-224.4, 305), at(0, 305), at(0, 57)],
  },
  {
    thickness: 450,
    partition: 270,
    headings: [150, 0],
    faces: [at(-275.7, 225), at(0, 225), at(0, 57)],
  },
  {
    thickness: 610,
    partition: 345,
    headings: [135, 30],
    faces: [at(-224.4, 305), at(0, 305), at(0, 65.8)],
  },
  {
    thickness: 610,
    partition: 15,
    headings: [330, 225],
    faces: [at(-224.4, -305), at(0, -305), at(0, -65.8)],
  },
  {
    thickness: 610,
    partition: 330,
    headings: [135, 30],
    faces: [at(-224.4, 305), at(0, 305), at(0, 65.8)],
  },
  {
    thickness: 450,
    partition: 270,
    headings: [135, 30],
    faces: [at(-144.4, 225), at(0, 225), at(0, 65.8)],
  },
])(
  'a room at $headings on the end of a $thickness mm wall with a partition at $partition',
  ({ thickness, partition, headings, faces }) => {
    const walls = [
      thickWall({ thickness }),
      wallOf('partition', [at(0, 0), towards(partition)]),
      ...roomAtTheOrigin({ headings, farSideX: 4000 }),
    ]

    it('has a clear outline that goes along the face of the thick wall to its square end', () => {
      const { clearPolygon } = onlyRoom(walls)

      expect(runsThrough(clearPolygon, faces)).toBe(true)
    })

    it('has a clear outline without a spike or a repeated point', () => {
      const { clearPolygon } = onlyRoom(walls)

      expect(spikesAndRepeats(clearPolygon)).toEqual([])
    })
  },
)

describe('a room beside a 610 mm wall that goes on in line as a 450 mm wall', () => {
  it('has a clear outline that goes straight from the one face to the other', () => {
    const walls = [
      thickWall({ thickness: 610 }),
      thickWall({ thickness: 450, heading: 0 }),
      ...roomAtTheOrigin({ headings: [135, 30], farSideX: 4000 }),
    ]

    const { clearPolygon } = onlyRoom(walls)

    expect(inARow(clearPolygon, [at(-224.4, 305), at(275.7, 225)])).toBe(true)
  })
})

describe.each<{ partition: number; headings: [number, number] }>([
  { partition: 345, headings: [135, 30] },
  { partition: 15, headings: [330, 225] },
  { partition: 330, headings: [135, 30] },
])(
  'a room at $headings whose wall leaves the end of a 610 mm wall, partition at $partition',
  ({ partition, headings }) => {
    it('has the floor that the walls leave free', () => {
      const walls = [
        thickWall({ thickness: 610 }),
        wallOf('partition', [at(0, 0), towards(partition)]),
        ...roomAtTheOrigin({ headings, farSideX: 4000 }),
      ]

      const { area } = onlyRoom(walls)

      expect(Math.abs(area - freeFloorArea(walls))).toBeLessThan(AREA_TOLERANCE_MM2)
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
