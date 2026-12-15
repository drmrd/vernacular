import { roomKey } from '../topology/room-key'
import type { RoomSceneNode, SceneGraph } from './scene-graph'

/**
 * Transitional: the key under which the project stores a room's overrides, which is the
 * wall-id key of the room and no longer the room node's id. Room commands take the id of the
 * room record instead, and this function goes away with that change. It returns undefined
 * when the graph holds no plan room for the node.
 */
export function legacyRoomKeyOf(graph: SceneGraph, roomNode: RoomSceneNode): string | undefined {
  const planRoom = graph.planGeometry
    ?.find((geometry) => geometry.floorId === roomNode.floorId)
    ?.rooms.find((room) => room.id === roomNode.id)
  return planRoom === undefined ? undefined : roomKey(planRoom)
}
