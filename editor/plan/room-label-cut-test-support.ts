import { createChimney } from '../../core'
import type { Chimney, Point, RoomSceneNode } from '../../core'
import {
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
  type Size,
} from '../../core/scene/room-cut-test-support'

const GROUND = 'floor-ground'
const STACK_SIZE_MM = 610
const WIDE_ROOM: Size = { width: 6000, depth: 4000 }
const NARROW_ROOM: Size = { width: 1114, depth: 4000 }
const DIVIDER_CENTER: Point = { x: 557, y: 1550 }
const DIVIDER_WIDTH_MM = 1200
const DIVIDER_DEPTH_MM = 1100
const PROBE: Point = { x: 500, y: 500 }

export const WIDE_ROOM_CENTER: Point = { x: 3000, y: 2000 }
export const NARROW_ROOM_CENTER: Point = { x: 557, y: 2000 }

/** One room as each way of deriving the scene graph gives it, so a test pins both. */
export interface NamedRoom {
  readonly name: string
  readonly room: RoomSceneNode
}

function stackOf(position: Point, width: number, depth: number): Chimney {
  return createChimney({ id: 'stack', position, width, depth, baseFloorId: GROUND })
}

function roomsWith(size: Size, stacks: Chimney[]): NamedRoom[] {
  const walls = rectangleWalls(GROUND, { x: 0, y: 0 }, size)
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return graphsOf(project).map(({ name, graph }) => ({
    name,
    room: roomAt(graph, GROUND, PROBE),
  }))
}

/** A 6 m by 4 m room that no stack touches. */
export function uncutRooms(): NamedRoom[] {
  return roomsWith(WIDE_ROOM, [])
}

/** A 6 m by 4 m room with a stack on its centroid, so the centroid is inside the stack. */
export function centerStackRooms(): NamedRoom[] {
  return roomsWith(WIDE_ROOM, [stackOf(WIDE_ROOM_CENTER, STACK_SIZE_MM, STACK_SIZE_MM)])
}

/** A narrow room that a wide stack splits in two, with the centroid inside the stack. */
export function dividedRooms(): NamedRoom[] {
  return roomsWith(NARROW_ROOM, [stackOf(DIVIDER_CENTER, DIVIDER_WIDTH_MM, DIVIDER_DEPTH_MM)])
}
