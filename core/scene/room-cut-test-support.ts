import { pointInPolygon } from '../geometry/polygon'
import type { PlanRegion } from '../geometry/region-difference'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Chimney, Floor, Point, Project, RoomRecord, Wall } from '../model/types'
import { deriveRooms } from '../topology/rooms'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import type { RoomCut } from './room-cut'

export const WALL_THICKNESS_MM = 114
export const GROUND = 'floor-ground'

export interface Size {
  readonly width: number
  readonly depth: number
}

export const STACK_SIZE_MM = 610
const STACK_FOOTPRINT: Size = { width: STACK_SIZE_MM, depth: STACK_SIZE_MM }
export const WIDE_ROOM: Size = { width: 6000, depth: 4000 }
export const WIDE_ROOM_CENTER: Point = { x: 3000, y: 2000 }
export const NARROW_ROOM: Size = { width: 1114, depth: 4000 }
export const NARROW_ROOM_CENTER: Point = { x: 557, y: 2000 }
/** A stack wider than the narrow room's clear width, so it leaves one piece north and one south. */
export const DIVIDER_CENTER: Point = { x: 557, y: 1550 }
export const DIVIDER_SIZE: Size = { width: 1200, depth: 1100 }

/** A chimney stack with id `stack` on the ground floor; 610 mm square unless `size` says otherwise. */
export function stackAt(position: Point, size: Size = STACK_FOOTPRINT): Chimney {
  return createChimney({
    id: 'stack',
    position,
    width: size.width,
    depth: size.depth,
    baseFloorId: GROUND,
  })
}

/** A stack on the ground floor that ends `heightAboveRoof` above the highest ceiling when no roof covers it. */
export function stackEndingAt(id: string, position: Point, heightAboveRoof: number): Chimney {
  return { ...stackAt(position), id, heightAboveRoof }
}

/** Four walls that close a rectangle with its minimum corner at `min`, with ids `<prefix>-0` to `<prefix>-3`. */
export function rectangleWalls(prefix: string, min: Point, size: Size): Wall[] {
  const { width, depth } = size
  const corners: Point[] = [
    min,
    { x: min.x + width, y: min.y },
    { x: min.x + width, y: min.y + depth },
    { x: min.x, y: min.y + depth },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

export function projectOf(floors: readonly Floor[], chimneys: readonly Chimney[] = []): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [...floors]
  project.chimneys = [...chimneys]
  return project
}

export function floorWithWalls(id: string, elevation: number, walls: Wall[]): Floor {
  return createFloor(id, { id, elevation, walls })
}

/** The room of the floor whose wall-centerline outline holds `inside`. */
export function roomAt(graph: SceneGraph, floorId: string, inside: Point): RoomSceneNode {
  const room = graph.rooms.find(
    (candidate) => candidate.floorId === floorId && pointInPolygon(inside, candidate.polygon),
  )
  if (room === undefined) {
    throw new Error(`no room on ${floorId} holds (${inside.x}, ${inside.y})`)
  }
  return room
}

export interface NamedGraph {
  readonly name: string
  readonly graph: SceneGraph
}

/** The graph of a project from the pure projection and from a fresh memoized deriver. */
export function graphsOf(project: Project): NamedGraph[] {
  return [
    { name: 'deriveSceneGraph', graph: deriveSceneGraph(project) },
    { name: 'createSceneGraphDeriver', graph: createSceneGraphDeriver()(project) },
  ]
}

/** The project with a record that sets the ceiling height of the one room that the walls of the floor close. */
export function withRoomCeiling(project: Project, floorId: string, height: number): Project {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  const [room] = deriveRooms(floor?.walls ?? [])
  if (room === undefined) throw new Error(`the walls of ${floorId} close no room`)
  const record: RoomRecord = {
    id: `record-${floorId}`,
    floorId,
    boundary: room.wallIds.map((wallId) => ({ wallId })),
    ceilingHeight: height,
  }
  return { ...project, roomRecords: [record] }
}

/**
 * The regions of the room's ceiling that its cut leaves. The field is read through a view that
 * names it, so that a cut without it fails here with a message and not with a missing property.
 */
export function ceilingRegionsOf(room: RoomSceneNode): readonly PlanRegion[] {
  const cut = room.cut as (RoomCut & { readonly ceiling?: readonly PlanRegion[] }) | undefined
  if (cut === undefined) throw new Error(`room ${room.id} has no cut`)
  if (cut.ceiling === undefined)
    throw new Error(`the cut of room ${room.id} has no ceiling regions`)
  return cut.ceiling
}
