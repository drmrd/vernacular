import { describe, expect, it } from 'vitest'
import { pointInPolygon, polygonCentroid } from '../geometry/polygon'
import { regionsArea, type PlanRegion } from '../geometry/region-difference'
import { createChimney, createWall } from '../model/factories'
import type { Chimney, Point, Wall } from '../model/types'
import {
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
  WALL_THICKNESS_MM,
  wallsAround,
} from './room-cut-test-support'
import { roomLabelAnchor } from './room-label-anchor'
import type { RoomSceneNode } from './scene-graph'

const GROUND = 'floor-ground'
const STACK_SIZE_MM = 610
const BIG_ROOM = { width: 6000, depth: 4000 }
const BIG_ROOM_CENTER: Point = { x: 3000, y: 2000 }
const BIG_ROOM_PROBE: Point = { x: 500, y: 500 }
const NARROW_ROOM = { width: 1114, depth: 4000 }
const NARROW_ROOM_PROBE: Point = { x: 500, y: 500 }
const SQUARE_ROOM = { width: 4000, depth: 4000 }
const SQUARE_ROOM_CENTER: Point = { x: 2000, y: 2000 }

function stackOf(position: Point, width = STACK_SIZE_MM, depth = STACK_SIZE_MM): Chimney {
  return createChimney({ id: 'stack', position, width, depth, baseFloorId: GROUND })
}

function roomWith(size: { width: number; depth: number }, probe: Point, stacks: Chimney[]) {
  const walls = rectangleWalls(GROUND, { x: 0, y: 0 }, size)
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return graphsOf(project).map(({ name, graph }) => ({
    name,
    room: roomAt(graph, GROUND, probe),
  }))
}

function insideAPiece(point: Point, pieces: readonly PlanRegion[]): boolean {
  return pieces.some(
    ({ outline, holes }) =>
      pointInPolygon(point, outline) && !holes.some((hole) => pointInPolygon(point, hole)),
  )
}

function bigRoomWith(stacks: Chimney[]) {
  return roomWith(BIG_ROOM, BIG_ROOM_PROBE, stacks)
}

describe('the label anchor of a room no stack cuts', () => {
  it.each(bigRoomWith([]))('is the centroid of the room outline ($name)', ({ room }) => {
    expect('cut' in room).toBe(false)
    expect(roomLabelAnchor(room)).toEqual(BIG_ROOM_CENTER)
  })
})

const THICK_WEST_WALL_MM = 600
const WEST_WALL_INDEX = 3

describe('the label anchor of a room with one wall much thicker than the others', () => {
  const walls = rectangleWalls('thick', { x: 0, y: 0 }, BIG_ROOM).map((wall, index) =>
    index === WEST_WALL_INDEX ? { ...wall, thickness: THICK_WEST_WALL_MM } : wall,
  )

  it.each(uncutRoomsWith(walls, BIG_ROOM_PROBE))(
    'is the centroid of the centerline outline, not of the clear outline ($name)',
    ({ room }) => {
      expect(roomLabelAnchor(room)).toEqual(BIG_ROOM_CENTER)
    },
  )
})

describe('the label anchor of a room cut by a stack away from its centroid', () => {
  it.each(bigRoomWith([stackOf({ x: 1000, y: 1000 })]))(
    'stays at the centroid of the room outline ($name)',
    ({ room }) => {
      expect(room.cut).toBeDefined()
      expect(roomLabelAnchor(room)).toEqual(polygonCentroid(room.polygon))
      expect(roomLabelAnchor(room)).toEqual(BIG_ROOM_CENTER)
    },
  )
})

describe('the label anchor of a room whose stack covers its centroid', () => {
  it.each(bigRoomWith([stackOf(BIG_ROOM_CENTER)]))(
    'moves off the stack into the remaining floor, outside the hole ($name)',
    ({ room }) => {
      const [piece] = room.cut!.clear
      const anchor = roomLabelAnchor(room)

      expect(anchor).not.toEqual(BIG_ROOM_CENTER)
      expect(room.cut!.clear).toHaveLength(1)
      expect(piece!.holes).toHaveLength(1)
      expect(pointInPolygon(anchor, piece!.outline)).toBe(true)
      expect(pointInPolygon(anchor, piece!.holes[0]!)).toBe(false)
    },
  )
})

describe('the label anchor of an L-shaped room whose centroid lies outside its outline', () => {
  const L_OUTLINE: Point[] = [
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { x: 6000, y: 1000 },
    { x: 1000, y: 1000 },
    { x: 1000, y: 6000 },
    { x: 0, y: 6000 },
  ]
  const L_ARM_PROBE: Point = { x: 500, y: 500 }
  const STACK_IN_THE_LONG_ARM: Point = { x: 5000, y: 500 }
  const L_ANCHOR: Point = { x: 500, y: 3443 }
  const walls = L_OUTLINE.map((corner, index) =>
    createWall(corner, L_OUTLINE[(index + 1) % L_OUTLINE.length]!, {
      id: `ell-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], [stackOf(STACK_IN_THE_LONG_ARM)])

  it.each(graphsOf(project))('lies on the floor that is left ($name)', ({ graph }) => {
    const room = roomAt(graph, GROUND, L_ARM_PROBE)

    expect(pointInPolygon(polygonCentroid(room.polygon), room.polygon)).toBe(false)
    expect(roomLabelAnchor(room)).toEqual(L_ANCHOR)
    expect(insideAPiece(L_ANCHOR, room.cut!.clear)).toBe(true)
  })
})

describe('the label anchor of a room with a void under its centroid and a stack elsewhere', () => {
  const courtyardWalls = [
    ...rectangleWalls('outer', { x: 0, y: 0 }, BIG_ROOM),
    ...rectangleWalls('court', { x: 2000, y: 1000 }, { width: 2000, depth: 2000 }),
  ]
  const project = projectOf(
    [floorWithWalls(GROUND, 0, courtyardWalls)],
    [stackOf({ x: 1000, y: 3000 })],
  )

  it.each(graphsOf(project))('never lies in a hole of the room ($name)', ({ graph }) => {
    const room = roomAt(graph, GROUND, BIG_ROOM_PROBE)
    const anchor = roomLabelAnchor(room)

    expect(room.cut).toBeDefined()
    expect(room.holes).toHaveLength(1)
    expect(insideAPiece(anchor, room.cut!.clear)).toBe(true)
  })
})

describe('the label anchor of a room that a stack divides in two', () => {
  const NORTH_PIECE_SOUTH_EDGE_MM = 2100
  const NORTH_PIECE_NORTH_EDGE_MM = 3943
  const CLEAR_WEST_EDGE_MM = 57
  const CLEAR_EAST_EDGE_MM = 1057
  const divider = stackOf({ x: 557, y: 1550 }, 1200, 1100)

  it.each(roomWith(NARROW_ROOM, NARROW_ROOM_PROBE, [divider]))(
    'lies in the larger of the two pieces ($name)',
    ({ room }) => {
      const anchor = roomLabelAnchor(room)

      expect(room.cut!.clear).toHaveLength(2)
      expect(polygonCentroid(room.polygon)).toEqual({ x: 557, y: 2000 })
      expect(anchor.x).toBeGreaterThan(CLEAR_WEST_EDGE_MM)
      expect(anchor.x).toBeLessThan(CLEAR_EAST_EDGE_MM)
      expect(anchor.y).toBeGreaterThan(NORTH_PIECE_SOUTH_EDGE_MM)
      expect(anchor.y).toBeLessThan(NORTH_PIECE_NORTH_EDGE_MM)
      expect(insideAPiece(anchor, room.cut!.clear)).toBe(true)
    },
  )
})

describe('the label anchor of a room that a stack divides into two pieces of equal area', () => {
  const middleDivider = stackOf({ x: 557, y: 2000 }, 1200, 1100)

  it.each(roomWith(NARROW_ROOM, NARROW_ROOM_PROBE, [middleDivider]))(
    'lies in the first piece, on every call ($name)',
    ({ room }) => {
      const [first, second] = room.cut!.clear
      const anchor = roomLabelAnchor(room)

      expect(room.cut!.clear).toHaveLength(2)
      expect(regionsArea([first!])).toBe(regionsArea([second!]))
      expect(insideAPiece(anchor, [first!])).toBe(true)
      expect(roomLabelAnchor(room)).toEqual(anchor)
    },
  )
})

describe('the label anchor of a room whose centroid is on a smaller piece of its floor', () => {
  const dividers = [1700, 2300].map((y) => ({
    ...stackOf({ x: 557, y }, 1200, 200),
    id: `stack-at-${y}`,
  }))

  it.each(roomWith(NARROW_ROOM, NARROW_ROOM_PROBE, dividers))(
    'stays at the centroid of the room outline ($name)',
    ({ room }) => {
      const centroid = polygonCentroid(room.polygon)
      const areas = room.cut!.clear.map((piece) => regionsArea([piece]))
      const under = room.cut!.clear.find((piece) => insideAPiece(centroid, [piece]))!

      expect(areas).toHaveLength(3)
      expect(regionsArea([under])).toBeLessThan(Math.max(...areas))
      expect(roomLabelAnchor(room)).toEqual(centroid)
    },
  )
})

describe('the label anchor of a room that a stack covers whole', () => {
  const coveringStack = stackOf(SQUARE_ROOM_CENTER, 4400, 4400)

  it.each(roomWith(SQUARE_ROOM, SQUARE_ROOM_CENTER, [coveringStack]))(
    'falls back to the centroid of the room outline ($name)',
    ({ room }) => {
      expect(room.cut!.clear).toEqual([])
      expect(roomLabelAnchor(room)).toEqual(SQUARE_ROOM_CENTER)
    },
  )
})

function onClearFloor(point: Point, room: RoomSceneNode): boolean {
  const inHole = (room.holes ?? []).some((hole) => pointInPolygon(point, hole))
  return pointInPolygon(point, room.clearPolygon) && !inHole
}

function uncutRoomsWith(walls: Wall[], probe: Point) {
  const project = projectOf([floorWithWalls(GROUND, 0, walls)])
  return graphsOf(project).map(({ name, graph }) => ({
    name,
    room: roomAt(graph, GROUND, probe),
  }))
}

describe('the label anchor of an L-shaped room that no stack cuts', () => {
  const walls = wallsAround('ell', [
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { x: 6000, y: 1200 },
    { x: 1200, y: 1200 },
    { x: 1200, y: 6000 },
    { x: 0, y: 6000 },
  ])

  it.each(uncutRoomsWith(walls, { x: 500, y: 500 }))(
    'lies inside the faces of the long arm ($name)',
    ({ room }) => {
      const anchor = roomLabelAnchor(room)

      expect(anchor.x).toBeCloseTo(600)
      expect(anchor.y).toBeCloseTo(3543)
      expect(onClearFloor(anchor, room)).toBe(true)
    },
  )
})

describe('the label anchor of a long room with partitions of the next rooms on one wall', () => {
  const walls = [
    ...wallsAround('long', [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 4000 },
      { x: 9000, y: 4000 },
      { x: 8000, y: 4000 },
      { x: 7000, y: 4000 },
      { x: 0, y: 4000 },
    ]),
    ...rectangleWalls('first-next', { x: 7000, y: 4000 }, { width: 1000, depth: 2000 }).slice(1),
    ...rectangleWalls('second-next', { x: 8000, y: 4000 }, { width: 1000, depth: 2000 }).slice(
      1,
      3,
    ),
  ]

  it.each(uncutRoomsWith(walls, { x: 500, y: 500 }))(
    'lies in the middle of the room ($name)',
    ({ room }) => {
      const anchor = roomLabelAnchor(room)

      expect(room.polygon.length).toBeGreaterThan(4)
      expect(anchor.x).toBeCloseTo(5000)
      expect(anchor.y).toBeCloseTo(2000)
    },
  )
})

describe('the label anchor of a U-shaped room', () => {
  const walls = wallsAround('u', [
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { x: 6000, y: 5000 },
    { x: 4800, y: 5000 },
    { x: 4800, y: 1200 },
    { x: 1200, y: 1200 },
    { x: 1200, y: 5000 },
    { x: 0, y: 5000 },
  ])

  it.each(uncutRoomsWith(walls, { x: 500, y: 500 }))(
    'lies on the floor, not in the yard between the arms ($name)',
    ({ room }) => {
      expect(onClearFloor(roomLabelAnchor(room), room)).toBe(true)
    },
  )
})

describe('the label anchor of a room around a courtyard', () => {
  const walls = [
    ...rectangleWalls('outer', { x: 0, y: 0 }, BIG_ROOM),
    ...rectangleWalls('court', { x: 2000, y: 1000 }, { width: 2000, depth: 2000 }),
  ]

  it.each(uncutRoomsWith(walls, BIG_ROOM_PROBE))(
    'lies on the floor, outside the courtyard ($name)',
    ({ room }) => {
      expect(room.holes).toHaveLength(1)
      expect(onClearFloor(roomLabelAnchor(room), room)).toBe(true)
    },
  )
})

describe('the label anchor of a room whose centroid lies on a wall', () => {
  const walls = wallsAround('short-ell', [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 1000 },
    { x: 1000, y: 1000 },
    { x: 1000, y: 3000 },
    { x: 0, y: 3000 },
  ])

  it.each(uncutRoomsWith(walls, { x: 500, y: 500 }))(
    'leaves the wall for the floor ($name)',
    ({ room }) => {
      const anchor = roomLabelAnchor(room)

      expect(anchor).not.toEqual({ x: 1500, y: 1000 })
      expect(onClearFloor(anchor, room)).toBe(true)
    },
  )
})
