import type { Chimney, Point, RoomSceneNode } from '../../core'
import {
  DIVIDER_CENTER,
  DIVIDER_SIZE,
  GROUND,
  NARROW_ROOM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
  type Size,
} from '../../core/scene/room-cut-test-support'

const PROBE: Point = { x: 500, y: 500 }

/** One room as each way of deriving the scene graph gives it, so a test pins both. */
export interface NamedRoom {
  readonly name: string
  readonly room: RoomSceneNode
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
  return roomsWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])
}

/** A narrow room that a wide stack splits in two, with the centroid inside the stack. */
export function dividedRooms(): NamedRoom[] {
  return roomsWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)])
}
