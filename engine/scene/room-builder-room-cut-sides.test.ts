import { describe, expect, it } from 'vitest'
import type { RoomSceneNode } from '../../core'
import {
  DIVIDER_CENTER,
  DIVIDER_SIZE,
  NARROW_ROOM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  rectangleWalls,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { roomWith } from './room-cut-test-support'
import {
  coincidentFacingSideFaces,
  inwardFacingSideFaces,
  openSideFaceCorners,
  ringLength,
  ringLengthTolerance,
  sideFaceArea,
  sideFaceMismatches,
  sideFacesAround,
  facesToward,
  slabSideFaces,
  slabThickness,
} from './room-side-face-test-support'

const COURT_MIN = { x: 2000, y: 1000 }
const COURT_SIZE = { width: 2000, depth: 2000 }
const OUTLINE_EDGES = 4
const STACK_HALF_MM = 305
const NORTH_WALL_CENTER = { x: 3000, y: 0 }
const SPLITTING_STACK = { width: 1400, depth: 1100 }
const COURT_SIDE_STACK = { x: 1000, y: 3000 }

const uncutRooms: ReadonlyArray<readonly [string, RoomSceneNode]> = [
  ['a plain rectangle', roomWith(WIDE_ROOM, [])],
  ['an interior void', roomWith(WIDE_ROOM, [], rectangleWalls('court', COURT_MIN, COURT_SIZE))],
]

describe('buildRoomShell floor slab side faces of a room that no stack cuts', () => {
  it.each(uncutRooms)('has no cut with %s', (_name, room) => {
    expect(room.cut).toBeUndefined()
  })

  it.each(uncutRooms)(
    'sets one inset face along each edge of the outline with %s',
    (_name, room) => {
      expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES)
      expect(sideFaceMismatches(room)).toEqual([])
    },
  )

  it.each(uncutRooms)('points every side face out of the slab with %s', (_name, room) => {
    expect(inwardFacingSideFaces(room)).toEqual([])
  })

  it.each(uncutRooms)('closes the ring of side faces at its corners with %s', (_name, room) => {
    expect(openSideFaceCorners(room)).toEqual([])
  })

  it.each(uncutRooms)(
    'has no two side faces facing each other in one plane with %s',
    (_name, room) => {
      expect(coincidentFacingSideFaces(room)).toEqual([])
    },
  )

  it.each(uncutRooms)(
    'has a side area of the outline length times the thickness with %s',
    (_name, room) => {
      const thickness = slabThickness(room)

      expect(thickness).toBeGreaterThan(0)
      expect(Math.abs(sideFaceArea(room) - ringLength(room) * thickness)).toBeLessThanOrEqual(
        ringLengthTolerance(room) * thickness,
      )
    },
  )

  it('builds no side face around an interior void', () => {
    const room = uncutRooms[1]![1]

    expect(room.holes).toHaveLength(1)
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES)
  })
})

const cutRooms: ReadonlyArray<readonly [string, RoomSceneNode]> = [
  ['a stack across a wall', roomWith(WIDE_ROOM, [stackAt(NORTH_WALL_CENTER)])],
  ['a stack through the middle', roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])],
  [
    'a stack against the inner face of a wall',
    roomWith(WIDE_ROOM, [stackAt({ x: 3000, y: 3638 })]),
  ],
  ['a stack flush with the outer edge', roomWith(WIDE_ROOM, [stackAt({ x: 248, y: 2000 })])],
  [
    'a stack that leaves strips of the wall band on both sides',
    roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)]),
  ],
  [
    'a stack that divides the slab in two',
    roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, SPLITTING_STACK)]),
  ],
  [
    'an interior void and a stack',
    roomWith(
      WIDE_ROOM,
      [stackAt(COURT_SIDE_STACK)],
      rectangleWalls('court', COURT_MIN, COURT_SIZE),
    ),
  ],
]

describe('buildRoomShell floor slab side faces of a room that a stack cuts', () => {
  it.each(cutRooms)('is cut with %s', (_name, room) => {
    expect(room.cut).toBeDefined()
  })

  it.each(cutRooms)('sets one inset face along each edge of every ring with %s', (_name, room) => {
    expect(sideFaceMismatches(room)).toEqual([])
  })

  it.each(cutRooms)('points every side face out of the slab with %s', (_name, room) => {
    expect(inwardFacingSideFaces(room)).toEqual([])
  })

  it.each(cutRooms)('closes each ring of side faces at its corners with %s', (_name, room) => {
    expect(openSideFaceCorners(room)).toEqual([])
  })

  it.each(cutRooms)(
    'has no two side faces facing each other in one plane with %s',
    (_name, room) => {
      expect(coincidentFacingSideFaces(room)).toEqual([])
    },
  )

  it.each(cutRooms)(
    'has a side area of the ring length times the thickness with %s',
    (_name, room) => {
      const thickness = slabThickness(room)

      expect(Math.abs(sideFaceArea(room) - ringLength(room) * thickness)).toBeLessThanOrEqual(
        ringLengthTolerance(room) * thickness,
      )
    },
  )
})

describe('buildRoomShell floor slab side faces along the notch of a stack across a wall', () => {
  const room = roomWith(WIDE_ROOM, [stackAt(NORTH_WALL_CENTER)])
  const around = { center: NORTH_WALL_CENTER, half: STACK_HALF_MM }

  it('keeps one piece with an eight-corner outline and a face along each of its edges', () => {
    expect(room.cut!.outer).toHaveLength(1)
    expect(room.cut!.outer[0]!.holes).toEqual([])
    expect(room.cut!.outer[0]!.outline).toHaveLength(OUTLINE_EDGES * 2)
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES * 2)
  })

  it('runs three faces along the notch, each facing into the stack', () => {
    const notch = sideFacesAround(room, around)

    expect(notch).toHaveLength(3)
    for (const face of notch) expect(facesToward(face, NORTH_WALL_CENTER)).toBe(true)
  })
})

describe('buildRoomShell floor slab side faces around the hole of a stack through the middle', () => {
  const room = roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])

  it('lines the hole with four faces that face into it', () => {
    const lining = sideFacesAround(room, { center: WIDE_ROOM_CENTER, half: STACK_HALF_MM })

    expect(lining).toHaveLength(OUTLINE_EDGES)
    for (const face of lining) expect(facesToward(face, WIDE_ROOM_CENTER)).toBe(true)
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES * 2)
  })
})

describe('buildRoomShell floor slab side faces of a room that a stack divides in two', () => {
  const room = roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, SPLITTING_STACK)])

  it('gives each piece its own four faces', () => {
    expect(room.cut!.outer).toHaveLength(2)
    for (const piece of room.cut!.outer) {
      expect(piece.outline).toHaveLength(OUTLINE_EDGES)
      expect(piece.holes).toEqual([])
    }
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES * 2)
  })
})

describe('buildRoomShell floor slab side faces of a room whose outline a stack leaves whole', () => {
  const room = roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)])

  it('lines the hole as well as the outline when strips of the wall band join the halves', () => {
    expect(room.cut!.clear).toHaveLength(2)
    expect(room.cut!.outer).toHaveLength(1)
    expect(room.cut!.outer[0]!.holes).toHaveLength(1)
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES * 2)
  })
})

describe('buildRoomShell floor slab side faces of a room with an interior void and a stack', () => {
  const room = roomWith(
    WIDE_ROOM,
    [stackAt(COURT_SIDE_STACK)],
    rectangleWalls('court', COURT_MIN, COURT_SIZE),
  )

  it('has a face along every edge of the outline, the void, and the stack', () => {
    expect(room.cut!.outer).toHaveLength(1)
    expect(room.cut!.outer[0]!.holes).toHaveLength(2)
    expect(slabSideFaces(room)).toHaveLength(OUTLINE_EDGES * 3)
  })
})
