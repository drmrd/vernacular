import { box, type Box } from '../geometry/testing/region-fixtures'
import { pointInPolygon } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'

export const THIN_MM = 114
export const MIDDLE_MM = 330
export const THICK_MM = 610

/** One wall from each corner of a closed loop to the next, with ids `<prefix>-<index>`. */
export function loopWalls(prefix: string, corners: readonly Point[], thickness: number): Wall[] {
  return corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, {
      id: `${prefix}-${index}`,
      thickness,
    }),
  )
}

export const LARGE_OUTER: Box = { minX: 0, minY: 0, maxX: 8000, maxY: 7000 }
export const SMALL_OUTER: Box = { minX: 0, minY: 0, maxX: 5000, maxY: 4000 }
export const MIDDLE_INNER: Box = { minX: 2500, minY: 2500, maxX: 5500, maxY: 4500 }

/** The 114 mm walls of an outer room, ids `outer-<index>`. */
export function outerWalls(bounds: Box): Wall[] {
  return loopWalls('outer', box(bounds), THIN_MM)
}

/** The walls of a room that stands free inside another. */
export function innerWalls(bounds: Box, thickness: number, prefix = 'inner'): Wall[] {
  return loopWalls(prefix, box(bounds), thickness)
}

/** The outer faces of a rectangular room: its centerline rectangle grown by half the wall. */
export function facesAround({ minX, minY, maxX, maxY }: Box, thickness: number): Point[] {
  const half = thickness / 2
  return box({ minX: minX - half, minY: minY - half, maxX: maxX + half, maxY: maxY + half })
}

export interface BuildingAroundRooms {
  readonly walls: readonly Wall[]
  /** The outer faces of each inner room. */
  readonly innerFaces: readonly (readonly Point[])[]
  /** The floor of the outer room: its clear outline less the inner faces. */
  readonly floorAreaMm2: number
  /** The slab of the outer room: its outer outline less the inner faces. */
  readonly slabAreaMm2: number
}

const ONE_SIDE_PAST: Box = { minX: 200, minY: 1200, maxX: 3000, maxY: 2800 }
const WEST_OF_TWO: Box = { minX: 2000, minY: 2500, maxX: 3500, maxY: 4500 }
const EAST_OF_TWO: Box = { minX: 3700, minY: 2500, maxX: 5500, maxY: 4500 }
const ALL_SIDES_PAST: Box = { minX: 200, minY: 200, maxX: 4800, maxY: 3800 }
const CLOSE_PAIR_WALL_MM = 300

/** An inner room whose west face passes the clear outline and the outer outline of the outer room. */
export const INNER_PAST_ONE_SIDE: BuildingAroundRooms = {
  walls: [...outerWalls(SMALL_OUTER), ...innerWalls(ONE_SIDE_PAST, THICK_MM)],
  innerFaces: [facesAround(ONE_SIDE_PAST, THICK_MM)],
  floorAreaMm2: 11_808_916,
  slabAreaMm2: 13_608_976,
}

/** Two inner rooms whose centerlines are 200 mm apart, so their faces overlap. */
export const TWO_INNER_ROOMS_THAT_OVERLAP: BuildingAroundRooms = {
  walls: [
    ...outerWalls(LARGE_OUTER),
    ...innerWalls(WEST_OF_TWO, CLOSE_PAIR_WALL_MM, 'west'),
    ...innerWalls(EAST_OF_TWO, CLOSE_PAIR_WALL_MM, 'east'),
  ],
  innerFaces: [
    facesAround(WEST_OF_TWO, CLOSE_PAIR_WALL_MM),
    facesAround(EAST_OF_TWO, CLOSE_PAIR_WALL_MM),
  ],
  floorAreaMm2: 45_562_996,
  slabAreaMm2: 48_982_996,
}

/** An inner room whose faces hold the whole clear outline and outer outline of the outer room. */
export const INNER_PAST_ALL_SIDES: BuildingAroundRooms = {
  walls: [...outerWalls(SMALL_OUTER), ...innerWalls(ALL_SIDES_PAST, THICK_MM)],
  innerFaces: [facesAround(ALL_SIDES_PAST, THICK_MM)],
  floorAreaMm2: 0,
  slabAreaMm2: 0,
}

/** The room with a corner of its centerline at the origin, where every outer loop here starts. */
export function outerRoomOf<Room extends { readonly polygon: readonly Point[] }>(
  rooms: readonly Room[],
): Room {
  const outer = rooms.find(({ polygon }) => polygon.some(({ x, y }) => x === 0 && y === 0))
  if (outer === undefined) throw new Error('no room has a corner at the origin')
  return outer
}

/** Whether the point lies in the clear outline and in none of the rings. */
export function liesOnFloor(
  point: Point,
  clearPolygon: readonly Point[],
  rings: readonly (readonly Point[])[],
): boolean {
  return (
    pointInPolygon(point, clearPolygon) && !rings.some((ring) => pointInPolygon(point, [...ring]))
  )
}
