import { roomKey } from '../topology/room-key'
import type { RoomSceneNode, SceneGraph } from './scene-graph'

/**
 * Transitional: the key under which the project stores a room's overrides, which is the
 * wall-id key of the room and no longer the room node's id. Its one remaining use is the room
 * inspector's fallback to a project's `roomOverrides`; it goes away with them when the migration
 * removes `roomOverrides` (kernel plan step 14.8).
 * It returns undefined when the graph holds no plan room for the node, which only a
 * hand-built graph without plan geometry (fixtures, stories) does: the running app always
 * sets `planGeometry`.
 */
export function legacyRoomKeyOf(graph: SceneGraph, roomNode: RoomSceneNode): string | undefined {
  const planRoom = graph.planGeometry
    ?.find((geometry) => geometry.floorId === roomNode.floorId)
    ?.rooms.find((room) => room.id === roomNode.id)
  return planRoom === undefined ? undefined : roomKey(planRoom)
}
