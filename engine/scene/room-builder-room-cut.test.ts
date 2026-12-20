import { describe, expect, it } from 'vitest'
import { polygonArea } from '../../core'
import type { Point, RoomSceneNode } from '../../core'
import { regionsArea } from '../../core/geometry/region-difference'
import {
  DIVIDER_CENTER,
  DIVIDER_SIZE,
  NARROW_ROOM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  rectangleWalls,
  stackAt,
  type Size,
} from '../../core/scene/room-cut-test-support'
import {
  ceilingTriangles,
  isCapped,
  roomWith,
  slabBaseFacesDown,
  slabBaseTriangles,
  slabTopTriangles,
  slabVertexCount,
  trianglesArea,
} from './room-cut-test-support'

const COURT_MIN = { x: 2000, y: 1000 }
const COURT_SIZE = { width: 2000, depth: 2000 }
const AREA_TOLERANCE_MM2 = 1
const CORNER_INSET_MM = 50
const JUST_OUTSIDE_MM = 50
const STACK_AT_COURT_SIDE: Point = { x: 1000, y: 3000 }
const COVERING_STACK: Size = { width: 4400, depth: 4400 }
const SQUARE_ROOM: Size = { width: 4000, depth: 4000 }
const CLOSET: Size = { width: 600, depth: 600 }
const CLOSET_STACK: Size = { width: 490, depth: 490 }

/** The footprint center and the four points `CORNER_INSET_MM` in from its corners. */
function insideFootprint(center: Point, size: Size): Point[] {
  const dx = size.width / 2 - CORNER_INSET_MM
  const dy = size.depth / 2 - CORNER_INSET_MM
  return [
    center,
    { x: center.x - dx, y: center.y - dy },
    { x: center.x + dx, y: center.y - dy },
    { x: center.x - dx, y: center.y + dy },
    { x: center.x + dx, y: center.y + dy },
  ]
}

function expectOpenAt(room: RoomSceneNode, points: readonly Point[]): void {
  const triangles = slabTopTriangles(room)
  for (const point of points)
    expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(false)
}

function expectTopCapAreaOfCut(room: RoomSceneNode): void {
  const area = trianglesArea(slabTopTriangles(room))
  expect(Math.abs(area - regionsArea(room.cut!.outer))).toBeLessThan(AREA_TOLERANCE_MM2)
}

describe('buildRoomShell floor slab of a room that no stack cuts', () => {
  it('caps the outer outline of a plain rectangle with its two triangles', () => {
    const room = roomWith(WIDE_ROOM, [])

    expect(room.cut).toBeUndefined()
    expect(slabTopTriangles(room)).toEqual([
      [
        { x: 6057, y: 4057 },
        { x: -57, y: 4057 },
        { x: -57, y: -57 },
      ],
      [
        { x: -57, y: -57 },
        { x: 6057, y: -57 },
        { x: 6057, y: 4057 },
      ],
    ])
  })

  it('leaves an interior void open and caps the floor around it', () => {
    const room = roomWith(WIDE_ROOM, [], rectangleWalls('court', COURT_MIN, COURT_SIZE))
    const triangles = slabTopTriangles(room)
    const floorArea =
      Math.abs(polygonArea(room.outerPolygon ?? room.clearPolygon)) -
      (room.holes ?? []).reduce((total, hole) => total + Math.abs(polygonArea(hole)), 0)

    expect(room.cut).toBeUndefined()
    expect(room.holes).toHaveLength(1)
    expect(isCapped(triangles, WIDE_ROOM_CENTER)).toBe(false)
    expect(isCapped(triangles, { x: 500, y: 500 })).toBe(true)
    expect(Math.abs(trianglesArea(triangles) - floorArea)).toBeLessThan(AREA_TOLERANCE_MM2)
  })
})

describe('buildRoomShell floor slab of a room with a stack through its middle', () => {
  const stack = stackAt(WIDE_ROOM_CENTER)
  const room = roomWith(WIDE_ROOM, [stack])
  const footprint = { width: stack.width, depth: stack.depth }

  it('has no top cap under the stack', () => {
    expect(room.cut!.outer).toHaveLength(1)
    expectOpenAt(room, insideFootprint(WIDE_ROOM_CENTER, footprint))
  })

  it('still caps the floor just outside the stack', () => {
    const justOutside = { x: WIDE_ROOM_CENTER.x + stack.width / 2 + JUST_OUTSIDE_MM, y: 2000 }

    expect(isCapped(slabTopTriangles(room), justOutside)).toBe(true)
  })

  it('caps exactly the floor that the cut leaves', () => {
    expectTopCapAreaOfCut(room)
  })
})

describe('buildRoomShell floor slab of a room that a stack divides in two', () => {
  const room = roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)])

  it('caps both pieces and nothing under the stack', () => {
    const triangles = slabTopTriangles(room)

    expect(room.cut!.clear).toHaveLength(2)
    expect(isCapped(triangles, { x: 557, y: 500 })).toBe(true)
    expect(isCapped(triangles, { x: 557, y: 3000 })).toBe(true)
    expectOpenAt(room, insideFootprint(DIVIDER_CENTER, DIVIDER_SIZE))
  })

  it('caps exactly the floor that the cut leaves', () => {
    expectTopCapAreaOfCut(room)
  })
})

describe('buildRoomShell floor slab of a room with an interior void and a stack', () => {
  const room = roomWith(
    WIDE_ROOM,
    [stackAt(STACK_AT_COURT_SIDE)],
    rectangleWalls('court', COURT_MIN, COURT_SIZE),
  )

  it('leaves both the void and the stack open and caps the floor between them', () => {
    const triangles = slabTopTriangles(room)

    expect(room.cut!.outer).toHaveLength(1)
    expect(room.cut!.outer[0]!.holes).toHaveLength(2)
    expectOpenAt(room, [
      WIDE_ROOM_CENTER,
      ...insideFootprint(STACK_AT_COURT_SIDE, { width: 610, depth: 610 }),
    ])
    expect(isCapped(triangles, { x: 500, y: 500 })).toBe(true)
    expect(isCapped(triangles, { x: 1400, y: 3000 })).toBe(true)
  })

  it('caps exactly the floor that the cut leaves', () => {
    expectTopCapAreaOfCut(room)
  })
})

describe('buildRoomShell floor slab of a room that a stack covers whole', () => {
  const room = roomWith(SQUARE_ROOM, [stackAt({ x: 2000, y: 2000 }, COVERING_STACK)])

  it('has no slab geometry and builds without throwing', () => {
    expect(room.cut!.outer).toEqual([])
    expect(() => slabTopTriangles(room)).not.toThrow()
    expect(slabVertexCount(room)).toBe(0)
  })
})

describe('buildRoomShell floor slab base cap of a cut room', () => {
  const cutRooms: ReadonlyArray<readonly [string, RoomSceneNode, readonly Point[]]> = [
    [
      'a stack through the middle',
      roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)]),
      insideFootprint(WIDE_ROOM_CENTER, { width: 610, depth: 610 }),
    ],
    [
      'a stack that divides it',
      roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)]),
      insideFootprint(DIVIDER_CENTER, DIVIDER_SIZE),
    ],
    [
      'an interior void and a stack',
      roomWith(
        WIDE_ROOM,
        [stackAt(STACK_AT_COURT_SIDE)],
        rectangleWalls('court', COURT_MIN, COURT_SIZE),
      ),
      [WIDE_ROOM_CENTER, ...insideFootprint(STACK_AT_COURT_SIDE, { width: 610, depth: 610 })],
    ],
  ]

  it.each(cutRooms)('has the opening of the top cap with %s', (_name, room, open) => {
    const base = slabBaseTriangles(room)

    for (const point of open) expect(isCapped(base, point), `${point.x}, ${point.y}`).toBe(false)
    expect(Math.abs(trianglesArea(base) - regionsArea(room.cut!.outer))).toBeLessThan(
      AREA_TOLERANCE_MM2,
    )
  })

  it.each(cutRooms)('has base triangles that face down with %s', (_name, room) => {
    expect(slabBaseTriangles(room).length).toBeGreaterThan(0)
    expect(slabBaseFacesDown(room)).toBe(true)
  })
})

describe('buildRoomShell ceiling of a room that no stack cuts', () => {
  it('keeps the two triangles of the clear outline of a plain rectangle', () => {
    const room = roomWith(WIDE_ROOM, [])

    expect(room.cut).toBeUndefined()
    expect(ceilingTriangles(room)).toEqual([
      [
        { x: 57, y: 57 },
        { x: 57, y: 3943 },
        { x: 5943, y: 3943 },
      ],
      [
        { x: 5943, y: 3943 },
        { x: 5943, y: 57 },
        { x: 57, y: 57 },
      ],
    ])
  })

  it('has no ceiling when the cut room is open to the sky', () => {
    const room = { ...roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)]), openToSky: true }

    expect(ceilingTriangles(room)).toEqual([])
  })
})

function expectCeilingAreaOfClear(room: RoomSceneNode): void {
  const area = trianglesArea(ceilingTriangles(room))
  expect(Math.abs(area - regionsArea(room.cut!.clear))).toBeLessThan(AREA_TOLERANCE_MM2)
}

describe('buildRoomShell ceiling of a room with a stack through its middle', () => {
  const stack = stackAt(WIDE_ROOM_CENTER)
  const room = roomWith(WIDE_ROOM, [stack])

  it('has no ceiling under the stack', () => {
    const triangles = ceilingTriangles(room)

    for (const point of insideFootprint(WIDE_ROOM_CENTER, { width: 610, depth: 610 }))
      expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(false)
  })

  it('still has ceiling just outside the stack', () => {
    const justOutside = { x: WIDE_ROOM_CENTER.x + stack.width / 2 + JUST_OUTSIDE_MM, y: 2000 }

    expect(isCapped(ceilingTriangles(room), justOutside)).toBe(true)
  })

  it('covers exactly the clear area that the cut leaves', () => {
    expectCeilingAreaOfClear(room)
  })
})

describe('buildRoomShell ceiling of a room that a stack divides in two', () => {
  const room = roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)])

  it('covers both pieces and nothing under the stack', () => {
    const triangles = ceilingTriangles(room)

    expect(room.cut!.clear).toHaveLength(2)
    expect(isCapped(triangles, { x: 557, y: 500 })).toBe(true)
    expect(isCapped(triangles, { x: 557, y: 3000 })).toBe(true)
    for (const point of insideFootprint(DIVIDER_CENTER, DIVIDER_SIZE))
      expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(false)
  })

  it('covers exactly the clear area, which is smaller than the floor slab area here', () => {
    const clearArea = regionsArea(room.cut!.clear)

    expect(regionsArea(room.cut!.outer) - clearArea).toBeGreaterThan(AREA_TOLERANCE_MM2)
    expectCeilingAreaOfClear(room)
  })
})

describe('buildRoomShell ceiling of a room with an interior void and a stack', () => {
  const room = roomWith(
    WIDE_ROOM,
    [stackAt(STACK_AT_COURT_SIDE)],
    rectangleWalls('court', COURT_MIN, COURT_SIZE),
  )

  it('leaves both the void and the stack open and covers the room between them', () => {
    const triangles = ceilingTriangles(room)

    expect(room.cut!.clear[0]!.holes).toHaveLength(2)
    for (const point of [
      WIDE_ROOM_CENTER,
      ...insideFootprint(STACK_AT_COURT_SIDE, { width: 610, depth: 610 }),
    ])
      expect(isCapped(triangles, point), `${point.x}, ${point.y}`).toBe(false)
    expect(isCapped(triangles, { x: 500, y: 500 })).toBe(true)
    expect(isCapped(triangles, { x: 1400, y: 3000 })).toBe(true)
    expectCeilingAreaOfClear(room)
  })
})

describe('buildRoomShell ceiling of a room with a stack across its north wall', () => {
  const room = roomWith(WIDE_ROOM, [stackAt({ x: 3000, y: 0 })])

  it('follows the clear outline of the notch, not the floor slab outline', () => {
    const triangles = ceilingTriangles(room)

    expect(regionsArea(room.cut!.outer) - regionsArea(room.cut!.clear)).not.toBeCloseTo(0, 0)
    expect(isCapped(triangles, { x: 3000, y: 100 })).toBe(false)
    expect(isCapped(triangles, { x: 3000, y: 400 })).toBe(true)
    expectCeilingAreaOfClear(room)
  })
})

describe('buildRoomShell ceiling of a room that a stack covers whole', () => {
  it('has no ceiling geometry and builds without throwing', () => {
    const room = roomWith(SQUARE_ROOM, [stackAt({ x: 2000, y: 2000 }, COVERING_STACK)])

    expect(room.cut!.clear).toEqual([])
    expect(() => ceilingTriangles(room)).not.toThrow()
    expect(ceilingTriangles(room)).toEqual([])
  })

  it('has no ceiling in a closet that the stack fills clear while the slab and plan outlines remain', () => {
    const room = roomWith(CLOSET, [stackAt({ x: 300, y: 300 }, CLOSET_STACK)])

    expect(room.cut!.clear).toEqual([])
    expect(room.cut!.outer.length).toBeGreaterThan(0)
    expect(room.cut!.plan.length).toBeGreaterThan(0)
    expect(() => ceilingTriangles(room)).not.toThrow()
    expect(ceilingTriangles(room)).toEqual([])
  })
})
