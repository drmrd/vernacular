import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { roomHit } from './room-hit'
import { roomLabel } from './room-label'
import type { RoomSceneNode } from './scene-graph'

export const ROOM_KIND_ID = 'room'

/**
 * Rooms as an element kind; the scene graph still derives their nodes,
 * and the plan view still draws them (#690).
 */
export const roomKind: ElementKind<RoomSceneNode> = {
  id: ROOM_KIND_ID,
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...roomHit,
  label: roomLabel,
}
