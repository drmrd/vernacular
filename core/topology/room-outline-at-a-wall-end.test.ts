import { describe, expect, it } from 'vitest'

import type { Point, Wall } from '../model/types'
import { snapped, towards } from './mixed-junction-test-support'
import { at, deriveDrawing, outlineOf, wallOf } from './partition-end-test-support'
import { inARow, startingAt, stepWalls } from './room-at-a-wall-step-test-support'
import { deriveRooms, type Room } from './rooms'
import { areaClearOf } from './wall-cover-test-support'
import { isPointFootprint } from './wall-footprint'

const AREA_TOLERANCE_MM2 = 10
/** The wall that closes each room lies on this line. */
const FAR_SIDE_X_MM = 3000

function onlyRoom(walls: readonly Wall[]): Room {
  const [room, ...others] = deriveRooms(walls)
  if (room === undefined || others.length > 0) throw new Error('expected one room')
  return room
}

/** The area of the room polygon that no footprint and no fill of the drawing covers. */
function freeFloorArea(walls: readonly Wall[]): number {
  const { footprints, fills } = deriveDrawing(walls)
  const ink = [
    ...footprints.filter((footprint) => !isPointFootprint(footprint)).map(outlineOf),
    ...fills.map((fill) => fill.polygon),
  ]
  return areaClearOf(onlyRoom(walls).polygon, ink)
}

interface ThinWallsOnAThickOne {
  readonly thickness: number
  /** The headings of the two 114 mm walls; the thick wall leaves the origin at 180 degrees. */
  readonly headings: readonly [number, number]
}

/** A thick wall and two thin ones that leave the origin, the thin ones closed on a far side. */
function wallsOnAThickOne({ thickness, headings }: ThinWallsOnAThickOne): Wall[] {
  const [up, down] = [towards(headings[0]), towards(headings[1])]
  const upCorner = at(FAR_SIDE_X_MM, up.y)
  const downCorner = at(FAR_SIDE_X_MM, down.y)
  return [
    wallOf('thick', [at(0, 0), towards(180)], thickness),
    wallOf('up', [at(0, 0), up]),
    wallOf('top', [up, upCorner]),
    wallOf('far', [upCorner, downCorner]),
    wallOf('bottom', [downCorner, down]),
    wallOf('down', [down, at(0, 0)]),
  ]
}

describe('a room where two thin walls end on both faces of a thicker one', () => {
  it.each<ThinWallsOnAThickOne>([
    { thickness: 610, headings: [120, 240] },
    { thickness: 610, headings: [120, 210] },
    { thickness: 450, headings: [135, 225] },
  ])(
    'has the floor that the walls leave free, $thickness mm wall, others at $headings',
    (junction) => {
      const walls = wallsOnAThickOne(junction)

      const { area } = onlyRoom(walls)

      expect(Math.abs(area - freeFloorArea(walls))).toBeLessThan(AREA_TOLERANCE_MM2)
    },
  )

  it('has a clear outline that goes along the end of the thick wall', () => {
    const { clearPolygon } = onlyRoom(wallsOnAThickOne({ thickness: 610, headings: [120, 240] }))

    expect(inARow(clearPolygon, [at(0, 305), at(0, -305)])).toBe(true)
  })
})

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
