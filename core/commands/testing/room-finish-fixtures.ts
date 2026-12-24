import { pointInPolygon } from '../../geometry/polygon'
import { createWall } from '../../model/factories'
import {
  roomSurfaceRef,
  type RoomSurfaceKind,
  type RoomSurfaceRef,
  type SurfaceTreatment,
} from '../../model/paint'
import type { Point, Project } from '../../model/types'
import { deriveSceneGraph, type RoomSceneNode } from '../../scene/scene-graph'
import { assignSurfaceTreatment, clearSurfacePaint } from '../handlers/paint-commands'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  PARTITION_END,
  PARTITION_START,
  twoLoopsWithoutRecords,
} from './room-record-fixtures'

export const LEFT_POINT: Point = { x: 1000, y: 1500 }
export const RIGHT_POINT: Point = { x: 3000, y: 1500 }
export const PARTITION_WALL_ID = 'g-partition'

/** Two loop floors with no records, the ground floor divided into a left and a right room. */
export function twoRoomProject(): Project {
  const project = twoLoopsWithoutRecords()
  const partition = createWall(PARTITION_START, PARTITION_END, { id: PARTITION_WALL_ID })
  const floors = project.floors.map((floor) =>
    floor.id === GROUND_FLOOR_ID ? { ...floor, walls: [...floor.walls, partition] } : floor,
  )
  return { ...project, floors }
}

/** The room node that holds the point, on the ground floor unless another floor is named. */
export function roomNodeAt(
  project: Project,
  point: Point,
  floorId: string = GROUND_FLOOR_ID,
): RoomSceneNode {
  const room = deriveSceneGraph(project).rooms.find(
    (node) => node.floorId === floorId && pointInPolygon(point, node.clearPolygon),
  )
  if (room === undefined) throw new Error(`expected a room at ${point.x}, ${point.y}`)
  return room
}

/** The floor or ceiling of the room at the point, as the room is now. */
export function roomSurfaceAt(
  project: Project,
  point: Point,
  kind: RoomSurfaceKind = 'room-floor',
): RoomSurfaceRef {
  return roomSurfaceRef(kind, roomNodeAt(project, point))
}

/** A two room project with a dispatcher, and the finish commands for its left room as it is now. */
export function leftRoomSession(project: Project = twoRoomProject()) {
  const dispatcher = dispatcherFor(project)
  const surface = (kind?: RoomSurfaceKind) => roomSurfaceAt(project, LEFT_POINT, kind)
  return {
    project,
    dispatcher,
    surface,
    room: () => roomNodeAt(project, LEFT_POINT),
    finish: (treatment: SurfaceTreatment, kind?: RoomSurfaceKind) =>
      dispatcher.dispatch(assignSurfaceTreatment(surface(kind), treatment)),
    clear: (kind?: RoomSurfaceKind) => dispatcher.dispatch(clearSurfacePaint(surface(kind))),
  }
}
