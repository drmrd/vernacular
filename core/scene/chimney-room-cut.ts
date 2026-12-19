import type { RoomCutShape } from '../elements/element-kind'
import type { ChimneySceneNode } from './chimney-scene-node'

/** A stack takes its whole footprint out of the rooms on the floor its segment stands on. */
export function chimneyRoomCut(node: ChimneySceneNode): RoomCutShape {
  return { floorId: node.floorId, footprint: node.corners }
}
