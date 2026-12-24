import { describe, expect, it } from 'vitest'
import {
  roomTarget,
  setRoomCustomPolygon,
  setRoomPurpose,
} from '../commands/handlers/room-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point, Project } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import {
  ALL_OF_INSIDE,
  INSIDE,
  LOWER,
  NARROW,
  PAIR,
  PARTS_OF_SET_BACK,
  SET_BACK,
  UPPER,
  WEST_OF_INSIDE,
  WIDE,
  ceilingRuns,
  floorWith,
  houseWith,
  loop,
  lower,
  onlyRoomOf,
  repeatedRuns,
  upper,
} from './sides-over-ceiling-test-support'

function upperRoomOf(project: Project) {
  return onlyRoomOf(deriveSceneGraph(project), UPPER)
}

function rectangle(corner: Point, opposite: Point): Point[] {
  return [corner, { x: opposite.x, y: corner.y }, opposite, { x: corner.x, y: opposite.y }]
}

describe('the sides of a room node that lie over a ceiling of the floor below', () => {
  it('name each side of an upper room that stands over the middle of a lower room', () => {
    const room = upperRoomOf(houseWith(lower(WIDE), INSIDE))

    expect(ceilingRuns(room)).toEqual(ALL_OF_INSIDE)
  })

  it('give only the part of a side of a set-back room that is over the ceiling', () => {
    const room = upperRoomOf(houseWith(lower(WIDE), SET_BACK))

    expect(ceilingRuns(room)).toEqual(PARTS_OF_SET_BACK)
  })

  it('count each of several lower rooms, and leave out the wall between them', () => {
    const room = upperRoomOf(houseWith(lower(PAIR), INSIDE))

    expect(ceilingRuns(room)).toEqual([
      'x = 5100: 900 to 3100',
      'x = 900: 900 to 3100',
      'y = 3100: 900 to 2900',
      'y = 3100: 3100 to 5100',
      'y = 900: 900 to 2900',
      'y = 900: 3100 to 5100',
    ])
  })

  it('name a stretch once when the outlines of two lower rooms lie over each other', () => {
    const project = houseWith(lower(PAIR), INSIDE)
    const dispatcher = projectDispatcher(project)
    const { rooms } = deriveSceneGraph(project)
    const [west, east] = rooms.filter(({ floorId }) => floorId === LOWER)
    const outlines = [
      [west!, rectangle({ x: 500, y: 500 }, { x: 3500, y: 3500 })],
      [east!, rectangle({ x: 2500, y: 500 }, { x: 5500, y: 3500 })],
    ] as const

    for (const [room, outline] of outlines) {
      dispatcher.dispatch(setRoomCustomPolygon(roomTarget(room), outline))
    }
    const room = upperRoomOf(project)

    expect(ceilingRuns(room)).toEqual(ALL_OF_INSIDE)
    expect(repeatedRuns(room)).toEqual([])
  })

  it('leave out a lower room that is open to the sky', () => {
    const project = houseWith(lower(PAIR), INSIDE)
    const east = deriveSceneGraph(project).rooms.find(
      ({ floorId, polygon }) => floorId === LOWER && polygon.some(({ x }) => x === 6000),
    )

    projectDispatcher(project).dispatch(setRoomPurpose(roomTarget(east!), 'courtyard'))

    expect(ceilingRuns(upperRoomOf(project))).toEqual(WEST_OF_INSIDE)
  })

  it('leave out what lies in a hole of the lower room and in no other lower room', () => {
    const ring = [
      ...loop({ x: 0, y: 0 }, { x: 9000, y: 9000 }),
      ...loop({ x: 3000, y: 3000 }, { x: 6000, y: 6000 }),
    ]
    const across = upper(loop({ x: 1000, y: 1000 }, { x: 8000, y: 4500 }))

    const room = upperRoomOf(houseWith(lower(ring), across))

    expect(ceilingRuns(room)).toEqual([
      'x = 8100: 900 to 4600',
      'x = 900: 900 to 4600',
      'y = 4600: 900 to 3000',
      'y = 4600: 3100 to 5900',
      'y = 4600: 6000 to 8100',
      'y = 900: 900 to 8100',
    ])
  })

  it('take the floor next below, and no floor further down', () => {
    const basement = floorWith('basement', WIDE, -3000)

    const room = upperRoomOf(houseWith(basement, lower(NARROW), INSIDE))

    expect(ceilingRuns(room)).toEqual(WEST_OF_INSIDE)
  })
})

/** An upper room whose west outer face lies `inside` millimeters inside the clear outline below. */
function upperRoomByTheWestWall(inside: number) {
  const walls = loop({ x: 200 + inside, y: 1000 }, { x: 4000, y: 3000 })
  return upperRoomOf(houseWith(lower(WIDE), upper(walls)))
}

const BUT_THE_WEST_SIDE = ['x = 4100: 900 to 3100', 'y = 3100: 100 to 4100', 'y = 900: 100 to 4100']

describe('a side that runs along the edge of the clear outline below', () => {
  it.each([
    ['right on it', 0],
    ['within the length tolerance inside it', LENGTH_TOLERANCE_MM / 2],
    ['within the length tolerance outside it', -LENGTH_TOLERANCE_MM / 2],
  ])('is not over the ceiling when it runs %s', (_where, inside) => {
    expect(ceilingRuns(upperRoomByTheWestWall(inside))).toEqual(BUT_THE_WEST_SIDE)
  })

  it('is over the ceiling one millimeter inside it', () => {
    expect(ceilingRuns(upperRoomByTheWestWall(1))).toEqual([
      'x = 101: 900 to 3100',
      'x = 4100: 900 to 3100',
      'y = 3100: 101 to 4100',
      'y = 900: 101 to 4100',
    ])
  })
})

describe('a room node with no side over a ceiling', () => {
  it.each([
    ['there is no floor below', [INSIDE]],
    ['its walls stand on the walls below', [lower(WIDE), upper(WIDE)]],
    [
      'it reaches out past the room below on each side',
      [lower(NARROW), upper(loop({ x: -500, y: -500 }, { x: 3500, y: 4500 }))],
    ],
  ])('has no field for it when %s', (_case, floors) => {
    expect(upperRoomOf(houseWith(...floors))).not.toHaveProperty('sidesOverCeiling')
  })
})
