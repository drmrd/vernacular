import { describe, expect, it } from 'vitest'

import { polygonArea } from '../geometry/polygon'
import { box } from '../geometry/testing/region-fixtures'
import type { Point, Wall } from '../model/types'
import {
  type Arm,
  areaCoveredTwice,
  drawArms,
  junctionCorners,
  snapped,
} from './mixed-junction-test-support'
import { at, deriveDrawing, outlineOf, wallOf } from './partition-end-test-support'
import {
  BENT_FACE_MM,
  BENT_OUTER_CORNER,
  hasPoint,
  inARow,
  startingAt,
  stepWalls,
} from './room-at-a-wall-step-test-support'
import { deriveRooms, type Room } from './rooms'
import { isPointFootprint } from './wall-footprint'

const STEP_AREA_MM2 = 20_659_006
const AREA_TOLERANCE_MM2 = 10

describe('a thick and a thin wall at a slight bend', () => {
  it.each([
    { degrees: 15, side: 59 },
    { degrees: 345, side: 59 },
    { degrees: 40, side: 74.4 },
  ])('end the thin wall on the line of the thick end, at $degrees degrees', ({ degrees, side }) => {
    const arms: Arm[] = [
      [610, 180],
      [114, degrees],
    ]
    const expected = [
      [at(0, -305), at(0, 305)],
      [at(0, side), at(0, -side)],
    ]

    expect(snapped(junctionCorners(arms), expected)).toEqual(expected)
    expect(areaCoveredTwice(drawArms(arms).rings)).toBeLessThan(1)
  })

  it('share their corners at 50 degrees', () => {
    const arms: Arm[] = [
      [610, 180],
      [114, 50],
    ]
    const expected = [
      [at(-181.5, -305), at(181.5, 305)],
      [at(181.5, 305), at(-181.5, -305)],
    ]

    expect(snapped(junctionCorners(arms), expected)).toEqual(expected)
  })
})

function onlyRoom(walls: readonly Wall[]): Room {
  const [room, ...others] = deriveRooms(walls)
  if (room === undefined || others.length > 0) throw new Error('expected one room')
  return room
}

function outerSideOf(room: Room, wallId: string): Point[] {
  const side = room.outlineWalls?.find((wall) => wall.wallId === wallId)?.outerSide
  return side ? [side.from, side.to] : []
}

const OTHER_DRAWINGS = [
  { drawing: 'mirrored in y', mirrored: true },
  { drawing: 'drawn end to start', reversed: true },
  { drawing: 'mirrored and drawn end to start', mirrored: true, reversed: true },
]

describe('the room of walls that step from 610 to 114 mm at a bend', () => {
  it('has a clear outline that steps along the end of the thick wall', () => {
    const room = onlyRoom(stepWalls())

    expect(inARow(room.clearPolygon, [at(3000, 305), at(3000, BENT_FACE_MM)])).toBe(true)
    expect(Math.abs(room.area - STEP_AREA_MM2)).toBeLessThan(AREA_TOLERANCE_MM2)
  })

  it.each(OTHER_DRAWINGS)('has the same area with the walls $drawing', (drawing) => {
    const room = onlyRoom(stepWalls(drawing))

    expect(Math.abs(room.area - STEP_AREA_MM2)).toBeLessThan(AREA_TOLERANCE_MM2)
  })

  it('names the side of the outer outline that runs along the outer face of each wall', () => {
    const room = onlyRoom(stepWalls())
    const faces = [
      [at(-57, -305), at(3000, -305)],
      [at(3000, -BENT_FACE_MM), BENT_OUTER_CORNER],
    ]
    const sides = ['step-0', 'step-1'].map((wallId) => outerSideOf(room, wallId))

    expect(snapped(sides, faces)).toEqual(faces)
  })

  it.each(OTHER_DRAWINGS)('has the same outer faces with the walls $drawing', (drawing) => {
    const y = drawing.mirrored ? -1 : 1
    const room = onlyRoom(stepWalls(drawing))
    const thickFace = [at(-57, -305 * y), at(3000, -305 * y)]
    const bentFace = [at(3000, -BENT_FACE_MM * y), at(BENT_OUTER_CORNER.x, BENT_OUTER_CORNER.y * y)]
    // The outline goes around a mirrored room the other way, so its sides run backward.
    const faces = drawing.mirrored
      ? [thickFace.reverse(), bentFace.reverse()]
      : [thickFace, bentFace]
    const sides = ['step-0', 'step-1'].map((wallId) => outerSideOf(room, wallId))
    const step = [at(3000, -305 * y), at(3000, -BENT_FACE_MM * y)] as const

    expect(inARow(room.outerPolygon, step)).toBe(true)
    expect(snapped(sides, faces)).toEqual(faces)
  })
})

/** The step room, with a partition from the step to the north wall. */
function twoRoomsAtAStep(): Wall[] {
  const [south, bent, east, , west] = stepWalls()
  const northEast = east!.end
  const middle = at(3000, northEast.y)
  return [
    south!,
    bent!,
    east!,
    wallOf('north-east', [northEast, middle]),
    wallOf('north-west', [middle, west!.start]),
    west!,
    wallOf('mid', [at(3000, 0), middle]),
  ]
}

describe('the rooms on both sides of a partition at a step from 610 to 114 mm', () => {
  const rooms = deriveRooms(twoRoomsAtAStep())
  const roomWith = (wallId: string): Room => rooms.find((room) => room.wallIds.includes(wallId))!

  it.each([
    { room: 'thick', wallId: 'step-0', area: 10_499_268, stepY: -305 },
    { room: 'thin', wallId: 'step-1', area: 9_731_420, stepY: -BENT_FACE_MM },
  ])('give the $room side its area and share the center line', ({ wallId, area, stepY }) => {
    const room = roomWith(wallId)
    const partition = room.outlineWalls?.find((wall) => wall.wallId === 'mid')

    expect(rooms).toHaveLength(2)
    expect(Math.abs(room.area - area)).toBeLessThan(AREA_TOLERANCE_MM2)
    expect(inARow(room.outerPolygon, [at(3000, stepY), at(3000, 4057)])).toBe(true)
    expect(partition).toMatchObject({ outsetMm: 0 })
    expect(partition?.outerSide).toBeUndefined()
  })
})

/** A 300 mm wall meets a 114 mm one at a bend, where another 300 mm wall leaves the room. */
function wallsWithCrossingFaces(): Wall[] {
  const corners = [at(0, 0), at(2000, 0), at(3500, 2000), at(3500, 3500), at(0, 3500)]
  return [
    ...corners.map((start, side) =>
      wallOf(
        `cross-${side}`,
        [start, corners[(side + 1) % corners.length]!],
        side === 0 ? 300 : 114,
      ),
    ),
    wallOf('outward', [at(2000, 0), at(2000, -1000)], 300),
  ]
}

describe('a room where the drawn faces at a corner cross on both of them', () => {
  it('has the crossing as the only point of its outlines there', () => {
    const room = onlyRoom(wallsWithCrossingFaces())
    const clear = [at(57, 150), at(2041.3, 150), at(3443, 2019), at(3443, 3443), at(57, 3443)]
    const outer = [at(-57, -150), at(1958.8, -150), at(3557, 1981), at(3557, 3557), at(-57, 3557)]
    const actual = [
      startingAt(room.clearPolygon, clear[0]!),
      startingAt(room.outerPolygon, outer[0]!),
    ]

    expect(snapped(actual, [clear, outer])).toEqual([clear, outer])
    expect(Math.abs(room.area - 9_840_163)).toBeLessThan(AREA_TOLERANCE_MM2)
  })
})

/** A 330 mm square with a 330 mm corner inside it, and a partition in line with one arm. */
function wallsAroundACorner(): Wall[] {
  const ring = [
    at(0, 0),
    at(3000, 0),
    at(6000, 0),
    at(6000, 3000),
    at(6000, 6000),
    at(0, 6000),
    at(0, 3000),
  ]
  return [
    ...ring.map((start, side) =>
      wallOf(`side-${side}`, [start, ring[(side + 1) % ring.length]!], 330),
    ),
    wallOf('corner-west', [at(0, 3000), at(3000, 3000)], 330),
    wallOf('corner-south', [at(3000, 3000), at(3000, 0)], 330),
    wallOf('partition', [at(3000, 3000), at(6000, 3000)]),
  ]
}

/** The area inside the outer faces of the 330 mm square. */
const OUTSIDE_AREA_MM2 = 6330 * 6330

describe('the rooms around a corner of thick walls that a partition goes on from', () => {
  const walls = wallsAroundACorner()
  const rooms = deriveRooms(walls)
  const outsideTheCorner = () => rooms.find(({ wallIds }) => wallIds.includes('side-4'))!

  it('take the outline of the room outside the corner around the whole corner', () => {
    const { clearPolygon } = outsideTheCorner()

    expect(inARow(clearPolygon, [at(3165, 3057), at(3165, 3165)])).toBe(true)
    expect(hasPoint(clearPolygon, at(165, 3165))).toBe(true)
  })

  it('cover, with the walls, the area inside the outside outline', () => {
    const { footprints, fills } = deriveDrawing(walls)
    const ink = [
      ...footprints.filter((footprint) => !isPointFootprint(footprint)).map(outlineOf),
      ...fills.map((fill) => fill.polygon),
    ]
    const covered =
      rooms.reduce((sum, room) => sum + room.area, 0) +
      ink.reduce((sum, ring) => sum + Math.abs(polygonArea(ring)), 0)

    expect(rooms).toHaveLength(3)
    expect(Math.abs(covered - OUTSIDE_AREA_MM2)).toBeLessThan(100)
  })

  it('names no outer side for a wall between two rooms', () => {
    const between = rooms
      .flatMap((room) => room.outlineWalls ?? [])
      .filter(({ outsetMm }) => outsetMm === 0)

    expect(between.length).toBeGreaterThan(0)
    expect(between.filter(({ outerSide }) => outerSide !== undefined)).toEqual([])
    expect(
      rooms
        .flatMap((room) => room.outlineWalls ?? [])
        .filter(({ outsetMm, outerSide }) => outsetMm > 0 && outerSide === undefined),
    ).toEqual([])
  })
})

describe('a room at a sharp corner of a 450 and a 114 mm wall', () => {
  it('has outlines that go around the square end of the thick wall', () => {
    const [southWest, southEast, northEast] = box({ minX: 0, minY: 0, maxX: 3000, maxY: 3000 })
    const room = onlyRoom([
      wallOf('thick', [southWest!, southEast!], 450),
      wallOf('east', [southEast!, northEast!]),
      wallOf('slant', [northEast!, southWest!]),
    ])

    expect(hasPoint(room.clearPolygon, at(305.6, 225))).toBe(true)
    expect(inARow(room.outerPolygon, [at(0, 80.6), at(0, -225)])).toBe(true)
  })
})
