import { pointInPolygon } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'

const WIDTH_MM = 4000
const DEPTH_MM = 3000
const CLOSET_SIZE_MM = 1000
const STUB_X_MM = 2000
const STUB_LENGTH_MM = 800

export const FLOOR_ID = 'ground'

/** A point inside the stub's room, the closet, the room around the closet, and the island. */
export const STUB_ROOM_POINT: Point = { x: 1000, y: 1500 }
export const CLOSET_POINT: Point = { x: 500, y: 500 }
export const BEDROOM_POINT: Point = { x: 3000, y: 2000 }
export const ISLAND_POINT: Point = { x: 2000, y: 1500 }
export const HALL_POINT: Point = { x: 500, y: 2500 }

const point = (x: number, y: number): Point => ({ x, y })

const ISLAND_SOUTH_WEST: Point = { x: 1500, y: 1000 }
const ISLAND_SOUTH_EAST: Point = { x: 2500, y: 1000 }
const ISLAND_NORTH_EAST: Point = { x: 2500, y: 2000 }
const ISLAND_NORTH_WEST: Point = { x: 1500, y: 2000 }

function outerWalls(): Wall[] {
  return [
    createWall(point(0, 0), point(WIDTH_MM, 0), { id: 'south' }),
    createWall(point(WIDTH_MM, 0), point(WIDTH_MM, DEPTH_MM), { id: 'east' }),
    createWall(point(WIDTH_MM, DEPTH_MM), point(0, DEPTH_MM), { id: 'north' }),
    createWall(point(0, DEPTH_MM), point(0, 0), { id: 'west' }),
  ]
}

/** One 4000 by 3000 room with a dead-end wall rising from its south wall. */
export function stubWalls(): Wall[] {
  return [
    ...outerWalls(),
    createWall(point(STUB_X_MM, 0), point(STUB_X_MM, STUB_LENGTH_MM), { id: 'stub' }),
  ]
}

/** The outer room with a closet walled off in its south-west corner. */
export function closetWalls(): Wall[] {
  return [
    ...outerWalls(),
    createWall(point(CLOSET_SIZE_MM, 0), point(CLOSET_SIZE_MM, CLOSET_SIZE_MM), {
      id: 'closet-east',
    }),
    createWall(point(0, CLOSET_SIZE_MM), point(CLOSET_SIZE_MM, CLOSET_SIZE_MM), {
      id: 'closet-north',
    }),
  ]
}

/** The outer room with a closed room standing free inside it. */
export function islandWalls(): Wall[] {
  return [
    ...outerWalls(),
    createWall(ISLAND_SOUTH_WEST, ISLAND_SOUTH_EAST, { id: 'i-south' }),
    createWall(ISLAND_SOUTH_EAST, ISLAND_NORTH_EAST, { id: 'i-east' }),
    createWall(ISLAND_NORTH_EAST, ISLAND_NORTH_WEST, { id: 'i-north' }),
    createWall(ISLAND_NORTH_WEST, ISLAND_SOUTH_WEST, { id: 'i-west' }),
  ]
}

interface RoomOutline {
  readonly clearPolygon: readonly Point[]
  readonly holes?: readonly (readonly Point[])[]
}

/** The room whose clear outline holds the point and none of whose holes does, so an island wins. */
export function roomHolding<Room extends RoomOutline>(
  rooms: readonly Room[],
  at: Point,
): Room | undefined {
  return rooms.find(
    (room) =>
      pointInPolygon(at, room.clearPolygon) &&
      !(room.holes ?? []).some((hole) => pointInPolygon(at, hole)),
  )
}
