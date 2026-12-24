import { expect } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import type { Floor, Point, RoomRecord, Wall } from '../model/types'
import { deriveFloorPlanGeometry, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { outdoorFaces, type OutdoorFace } from './outdoor-faces'

const FLOOR_ID = 'ground'
const WALL_THICKNESS_MM = 100
export const WIDTH_MM = 6000
export const DEPTH_MM = 4000

export function wall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
}

/** The walls `<name>-south`, `-east`, `-north`, and `-west` of a rectangle, counterclockwise. */
export function ringWalls(name: string, low: Point, high: Point): Wall[] {
  return [
    wall(`${name}-south`, low, { x: high.x, y: low.y }),
    wall(`${name}-east`, { x: high.x, y: low.y }, high),
    wall(`${name}-north`, high, { x: low.x, y: high.y }),
    wall(`${name}-west`, { x: low.x, y: high.y }, low),
  ]
}

const SOUTH_WEST = { x: 0, y: 0 }
const SOUTH_EAST = { x: WIDTH_MM, y: 0 }
const NORTH_EAST = { x: WIDTH_MM, y: DEPTH_MM }
const NORTH_WEST = { x: 0, y: DEPTH_MM }

/** An invented house of one room, drawn counterclockwise from the origin. */
export const HOUSE_WALLS: readonly Wall[] = [
  wall('south', SOUTH_WEST, SOUTH_EAST),
  wall('east', SOUTH_EAST, NORTH_EAST),
  wall('north', NORTH_EAST, NORTH_WEST),
  wall('west', NORTH_WEST, SOUTH_WEST),
]

/** The lines of the faces of `HOUSE_WALLS`, which walls added beside them leave as they are. */
export const HOUSE_FACES: readonly string[] = [
  'east right 0 to 4000',
  'north right 0 to 6000',
  'south right 0 to 6000',
  'west right 0 to 4000',
]

export function storyOf(walls: readonly Wall[]): Floor {
  return createFloor('Ground', { id: FLOOR_ID, walls: [...walls] })
}

export function roomRecord(
  wallIds: readonly string[],
  details: Partial<RoomRecord> = {},
): RoomRecord {
  const boundary = wallIds.map((wallId) => ({ wallId }))
  return { id: 'room-record', floorId: FLOOR_ID, boundary, ...details }
}

/** The plan geometry of the walls, after a check that the record did bind to a room. */
export function geometryWithRecord(walls: readonly Wall[], record: RoomRecord): FloorPlanGeometry {
  const geometry = deriveFloorPlanGeometry(storyOf(walls), { records: [record] })
  expect(geometry.rooms.map((room) => room.recordId)).toContain(record.id)
  return geometry
}

/** One line for each face, in a fixed order, with distances to the nearest millimeter. */
export function faceLines(faces: readonly OutdoorFace[]): string[] {
  return faces
    .map(
      ({ wallId, side, fromMm, toMm }) =>
        `${wallId} ${side} ${Math.round(fromMm)} to ${Math.round(toMm)}`,
    )
    .sort()
}

export function facesOfFloor(floor: Floor): string[] {
  return faceLines(outdoorFaces(deriveFloorPlanGeometry(floor)))
}

export function facesOf(walls: readonly Wall[]): string[] {
  return facesOfFloor(storyOf(walls))
}
