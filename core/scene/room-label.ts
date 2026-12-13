import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { RoomSceneNode } from './scene-graph'

export const roomLabel: ElementLabel<RoomSceneNode> = (node, index) =>
  node.name === undefined || node.name === '' ? numberedLabel('Room', index) : `Room ${node.name}`
