import { describe, expect, it } from 'vitest'
import { pointInPolygon, polygonCentroid } from '../geometry/polygon'
import { regionsArea, type PlanRegion } from '../geometry/region-difference'
import { createChimney, createWall } from '../model/factories'
import type { Chimney, Point } from '../model/types'
import {
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
  WALL_THICKNESS_MM,
} from './room-cut-test-support'
import { roomLabelAnchor } from './room-label-anchor'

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
