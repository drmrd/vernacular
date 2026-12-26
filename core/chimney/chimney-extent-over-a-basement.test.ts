import { describe, expect, it } from 'vitest'
import type { PlanRegion } from '../geometry/region-difference'
import { createChimney, createFloor } from '../model/factories'
import type { Floor, Point } from '../model/types'
import { chimneyExtent, NO_ROOF_OVER } from './chimney-extent'

const BASEMENT = 'floor-basement'
const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const CEILING = 2700
const BASEMENT_ELEVATION = -2600
const UPPER_ELEVATION = 3000
const GRADE = -600
/** Under the basement floor at this grade, 1900 of its 2700 mm ceiling height are above ground. */
const LOW_GRADE = -1800

const FLOORS: Floor[] = [
  [BASEMENT, BASEMENT_ELEVATION] as const,
  [GROUND, 0] as const,
  [UPPER, UPPER_ELEVATION] as const,
].map(([id, elevation]) => createFloor(id, { id, elevation, defaultCeilingHeight: CEILING }))

/** A 600 by 400 mm stack on the ground floor, from x 700 to 1300 and y 800 to 1200. */
const STACK = createChimney({
  id: 'stack',
  position: { x: 1000, y: 1000 },
  width: 600,
  depth: 400,
  baseFloorId: GROUND,
})

function box(min: Point, max: Point): Point[] {
  return [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }]
}

function room(outline: Point[], ...holes: Point[][]): PlanRegion {
  return { outline, holes }
}

const AROUND_THE_STACK = room(box({ x: 0, y: 0 }, { x: 4000, y: 4000 }))
const AWAY_FROM_THE_STACK = room(box({ x: 5000, y: 0 }, { x: 9000, y: 4000 }))
const RING_AROUND_THE_STACK = room(
  box({ x: -2000, y: -2000 }, { x: 4000, y: 4000 }),
  box({ x: 0, y: 0 }, { x: 2000, y: 2000 }),
)
/** Two rooms that hold the corners of the stack and leave a slot under its center. */
const BOTH_SIDES_OF_THE_CENTER = [
  room(box({ x: 0, y: 0 }, { x: 950, y: 4000 })),
  room(box({ x: 1050, y: 0 }, { x: 4000, y: 4000 })),
]

type RoomsByFloor = [string, PlanRegion[]][]

function bottomWithRooms(rooms: RoomsByFloor, gradeElevation = GRADE): number {
  return chimneyExtent(STACK, {
    floors: FLOORS,
    gradeElevation,
    roofHeightAt: NO_ROOF_OVER,
    houseOutlines: new Map(rooms),
  }).bottomWorld
}

describe('chimneyExtent bottom over a basement', () => {
  it.each<[string, RoomsByFloor]>([
    [
      'stands outside every room of its floor and the basement',
      [
        [GROUND, [AWAY_FROM_THE_STACK]],
        [BASEMENT, []],
      ],
    ],
    [
      'is held by a room of a floor above only',
      [
        [GROUND, [AWAY_FROM_THE_STACK]],
        [UPPER, [AROUND_THE_STACK]],
      ],
    ],
    ['stands in the hole of the one room around it', [[GROUND, [RING_AROUND_THE_STACK]]]],
    ['has only its center outside the house', [[GROUND, BOTH_SIDES_OF_THE_CENTER]]],
  ])('goes down to grade when the stack %s', (_case, rooms) => {
    expect(bottomWithRooms(rooms)).toBe(GRADE)
  })

  it.each<[string, RoomsByFloor]>([
    ['a room of its floor holds it', [[GROUND, [AROUND_THE_STACK]]]],
    [
      'a room of a floor below holds it',
      [
        [GROUND, [AWAY_FROM_THE_STACK]],
        [BASEMENT, [AROUND_THE_STACK]],
      ],
    ],
  ])('starts at the base floor when %s', (_case, rooms) => {
    expect(bottomWithRooms(rooms)).toBe(0)
  })

  it('goes down to grade over a basement that stands mostly above ground', () => {
    const rooms: RoomsByFloor = [
      [GROUND, [AWAY_FROM_THE_STACK]],
      [BASEMENT, []],
    ]

    expect(bottomWithRooms(rooms, LOW_GRADE)).toBe(LOW_GRADE)
  })

  it('starts at the base floor when the outlines of the house are not known', () => {
    const extent = chimneyExtent(STACK, {
      floors: FLOORS,
      gradeElevation: GRADE,
      roofHeightAt: NO_ROOF_OVER,
    })

    expect(extent.bottomWorld).toBe(0)
  })
})
