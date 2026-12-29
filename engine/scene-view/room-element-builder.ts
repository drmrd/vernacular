import type { RoomSceneNode } from '../../core'
import { buildRoomShell } from '../scene/room-builder'
import type { ElementBuilder } from './element-builder'
import { regionBelowFace } from './finish-region-covers'
import { perNodeBuilder } from './per-node-builder'
import { roomSceneNodeEqual } from './room-scene-node-equal'

export const roomBuilder: ElementBuilder<RoomSceneNode> = perNodeBuilder<RoomSceneNode>({
  kind: 'room',
  build: (node, context) =>
    buildRoomShell(node, context.materials, {
      paint: context.paint,
      regionAtLowestEdge: (face) => regionBelowFace(face, context),
    }),
  same: roomSceneNodeEqual,
  // A finish region on the wall above changes what the band draws, but not the node.
  stamp: ({ outerWallFaces = [] }, context) =>
    JSON.stringify(outerWallFaces.map((face) => regionBelowFace(face, context))),
})
