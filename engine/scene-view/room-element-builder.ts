import type { RoomSceneNode } from '../../core'
import { buildRoomShell } from '../scene/room-builder'
import type { ElementBuilder } from './element-builder'
import { perNodeBuilder } from './per-node-builder'
import { roomSceneNodeEqual } from './room-scene-node-equal'

export const roomBuilder: ElementBuilder<RoomSceneNode> = perNodeBuilder<RoomSceneNode>({
  kind: 'room',
  build: (node, context) => buildRoomShell(node, context.materials, context.paint),
  same: roomSceneNodeEqual,
})
